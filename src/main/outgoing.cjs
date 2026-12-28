const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const maxTotal = 25 * 1024 * 1024;
const tooLarge = "첨부파일은 합쳐서 25MB까지 보낼 수 있습니다.";

// Drafts hold opaque IDs. File paths stay in the main process, inside the
// encrypted settings, so drafts keep their attachments after a restart.
module.exports = function outgoing(registry, persist, fetchOriginal) {
  return {
    async add(paths) {
      const added = [];
      for (const file of paths) {
        if (typeof file !== "string" || !path.isAbsolute(file)) continue;
        const info = await fs.promises.stat(file);
        const name = path.basename(file);
        if (!info.isFile()) throw Error(name + " · 파일만 첨부할 수 있습니다.");
        if (info.size > maxTotal) throw Error(name + " · " + tooLarge);
        added.push({ id: randomUUID(), name, size: info.size, path: file });
      }
      for (const { id, path } of added) registry[id] = path;
      if (added.length) persist();
      return added.map(({ id, name, size }) => ({ id, name, size }));
    },
    prune(drafts) {
      const used = new Set(
        drafts.flatMap((d) => (d.attachments || []).map((f) => f.id)),
      );
      let changed = false;
      for (const id of Object.keys(registry)) {
        if (used.has(id)) continue;
        delete registry[id];
        changed = true;
      }
      if (changed) persist();
    },
    async resolve(list = []) {
      const files = [];
      let total = 0;
      for (const { id, name, cid, source } of list) {
        let content;
        if (source) {
          content = await fetchOriginal(source);
          // Stop instead of sending an empty file in place of the original.
          if (!content?.length && source.file?.size)
            throw Error(
              name + " · 원본 첨부파일을 가져오지 못했습니다. 다시 시도하세요.",
            );
        } else {
          const file = Object.hasOwn(registry, id) && registry[id];
          try {
            if (total + (await fs.promises.stat(file)).size > maxTotal)
              throw Object.assign(Error(tooLarge), { limit: true });
            content = await fs.promises.readFile(file);
          } catch (e) {
            if (e.limit) throw e;
            throw Error(
              name +
                " · 파일을 읽을 수 없습니다. 첨부를 지우고 다시 추가하세요.",
            );
          }
        }
        total += content.length;
        if (total > maxTotal) throw Error(tooLarge);
        files.push({
          filename: name,
          content,
          ...(cid ? { cid, contentDisposition: "inline" } : {}),
        });
      }
      return files;
    },
  };
};
