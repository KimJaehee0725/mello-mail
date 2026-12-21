const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const hash = (value) => createHash("sha256").update(value).digest("hex");
const month = 30 * 86400000;

// Separate encrypted records keep startup reads bounded regardless of inbox size.
module.exports = function cache(root, storage, now = Date.now) {
  const dir = (email) => path.join(root, hash(email));
  const list = (folder) =>
    fs.existsSync(folder) ? fs.readdirSync(folder) : [];
  const digest = new Map();
  function drop(file) {
    digest.delete(file);
    fs.rmSync(file, { force: true });
  }
  function entries(email) {
    const folder = dir(email);
    return list(folder).flatMap((name) => {
      const file = path.join(folder, name);
      const match = /^(\d+)-([a-f0-9]{64})$/.exec(name);
      if (!match || Number(match[1]) <= now() - month) {
        drop(file);
        return [];
      }
      return [{ file, date: Number(match[1]), key: match[2] }];
    });
  }
  function put(row) {
    if (
      !row.inbox ||
      !Number.isSafeInteger(row.date) ||
      row.date <= now() - month
    )
      return;
    const folder = dir(row.account);
    const file = path.join(folder, row.date + "-" + hash(row.id));
    const json = JSON.stringify(row);
    const fingerprint = hash(json);
    if (digest.get(file) === fingerprint) return;
    fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
    fs.writeFileSync(file + ".tmp", storage.encryptString(json), {
      mode: 0o600,
    });
    fs.renameSync(file + ".tmp", file);
    digest.set(file, fingerprint);
  }
  const load = (file) =>
    JSON.parse(storage.decryptString(fs.readFileSync(file)));
  return {
    sweep(accounts) {
      for (const a of accounts) entries(a.email);
    },
    read(accounts, exclude = [], limit = 40) {
      const known = new Set(exclude.map(hash));
      const files = accounts
        .flatMap((a) => entries(a.email))
        .filter((x) => !known.has(x.key))
        .sort((a, b) => b.date - a.date);
      const rows = [];
      for (const { file } of files) {
        if (rows.length >= limit) break;
        try {
          rows.push(load(file));
        } catch {
          drop(file);
        }
      }
      return rows;
    },
    append(rows) {
      for (const row of rows) put(row);
    },
    update(email, rows, snapshot = rows) {
      // Only reconcile the window Gmail actually returned. Older rows stay local.
      const cutoff =
        snapshot.length < 40
          ? -Infinity
          : Math.min(...snapshot.map((r) => r.date));
      const current = new Map(rows.map((r) => [hash(r.id), r.date]));
      for (const item of entries(email))
        if (
          current.has(item.key)
            ? current.get(item.key) !== item.date
            : item.date > cutoff
        )
          drop(item.file);
      for (const row of rows) if (row.account === email) put(row);
    },
    forgetMessage(email, mid) {
      const key = hash(email + "/" + mid);
      for (const item of entries(email)) if (item.key === key) drop(item.file);
    },
    patch(email, mid, add, remove, label) {
      const key = hash(email + "/" + mid);
      const item = entries(email).find((x) => x.key === key);
      if (!item) return;
      if (remove.includes("INBOX")) return drop(item.file);
      const row = load(item.file);
      for (const [flag, field] of [
        ["UNREAD", "unread"],
        ["STARRED", "star"],
      ]) {
        if (add.includes(flag)) row[field] = true;
        if (remove.includes(flag)) row[field] = false;
      }
      if (label) row.label = label;
      put(row);
    },
    remove(email) {
      digest.clear();
      fs.rmSync(email ? dir(email) : root, { force: true, recursive: true });
    },
  };
};
