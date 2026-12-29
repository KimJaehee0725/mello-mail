const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { categories } = require("./mail-query.cjs");
const hash = (value) => createHash("sha256").update(value).digest("hex");

// File names carry folder flags, so opening a folder decrypts only its own mail.
const flags = (row) =>
  (row.inbox ? "i" : "") +
  (row.sent ? "s" : "") +
  (row.star ? "f" : "") +
  (row.spam ? "j" : "") +
  (categories.includes(row.label) ? categories.indexOf(row.label) : "");
function inFolder(folder, value) {
  if (folder === "spam" || value.includes("j"))
    return folder === "spam" && value.includes("j");
  if (folder === "archive") return !/[is]/.test(value);
  const label = categories.indexOf(folder);
  const flag = { sent: "s", star: "f" }[folder];
  return value.includes(flag || (label < 0 ? "i" : String(label)));
}

// Separate encrypted records keep startup reads bounded regardless of mailbox size.
module.exports = function cache(root, storage, max = 2000) {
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
      const match = /^(\d+)-([a-f0-9]{64})(?:-([a-z0-9]*))?$/.exec(name);
      if (!match) {
        drop(file);
        return [];
      }
      // Records without flags come from versions that stored only the inbox.
      return [
        {
          file,
          date: Number(match[1]),
          key: match[2],
          flags: match[3] ?? "i",
        },
      ];
    });
  }
  const index = (email) => new Map(entries(email).map((x) => [x.key, x]));
  function put(row, previous) {
    if (!Number.isSafeInteger(row.date) || row.date < 0) return;
    const folder = dir(row.account);
    const file = path.join(
      folder,
      [row.date, hash(row.id), flags(row)].join("-"),
    );
    const json = JSON.stringify(row);
    const fingerprint = hash(json);
    if (digest.get(file) !== fingerprint) {
      fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
      fs.writeFileSync(file + ".tmp", storage.encryptString(json), {
        mode: 0o600,
      });
      fs.renameSync(file + ".tmp", file);
      digest.set(file, fingerprint);
    }
    if (previous && previous.file !== file) drop(previous.file);
  }
  function load(file) {
    try {
      const json = storage.decryptString(fs.readFileSync(file));
      const row = JSON.parse(json);
      digest.set(file, hash(json));
      return row;
    } catch {
      drop(file);
    }
  }
  function trim(email) {
    const all = entries(email);
    if (all.length <= max) return;
    all.sort((a, b) => b.date - a.date);
    for (const { file } of all.slice(max)) drop(file);
  }
  return {
    sweep(accounts) {
      for (const a of accounts) trim(a.email);
    },
    read(accounts, exclude = [], limit = 40, folder = "inbox") {
      const known = new Set(exclude.map(hash));
      const files = accounts
        .flatMap((a) => entries(a.email))
        .filter((x) => !known.has(x.key) && inFolder(folder, x.flags))
        .sort((a, b) => b.date - a.date);
      const rows = [];
      for (const { file } of files) {
        if (rows.length >= limit) break;
        const row = load(file);
        if (row) rows.push(row);
      }
      return rows;
    },
    // Finds stored messages by Gmail ID, so a sync downloads each body once.
    lookup(email) {
      const items = index(email);
      return (mid) => {
        const item = items.get(hash(email + "/" + mid));
        return item && load(item.file);
      };
    },
    append(rows) {
      for (const [email, group] of Map.groupBy(rows, (row) => row.account)) {
        const items = index(email);
        for (const row of group) put(row, items.get(hash(row.id)));
        trim(email);
      }
    },
    update(email, rows, snapshot = rows, folder = "inbox") {
      // Only reconcile the window Gmail actually returned. Older rows stay local.
      const cutoff =
        snapshot.length < 40
          ? -Infinity
          : Math.min(...snapshot.map((r) => r.date));
      const current = new Set(rows.map((r) => hash(r.id)));
      const items = index(email);
      for (const item of items.values())
        if (
          !current.has(item.key) &&
          item.date > cutoff &&
          inFolder(folder, item.flags)
        )
          drop(item.file);
      for (const row of rows)
        if (row.account === email) put(row, items.get(hash(row.id)));
      trim(email);
    },
    forgetMessage(email, mid) {
      const item = index(email).get(hash(email + "/" + mid));
      if (item) drop(item.file);
    },
    patch(email, mid, add, remove, label) {
      const item = index(email).get(hash(email + "/" + mid));
      const row = item && load(item.file);
      if (!row) return;
      for (const [flag, field] of [
        ["UNREAD", "unread"],
        ["STARRED", "star"],
        ["INBOX", "inbox"],
        ["SPAM", "spam"],
      ]) {
        if (add.includes(flag)) row[field] = true;
        if (remove.includes(flag)) row[field] = false;
      }
      if (label) row.label = label;
      put(row, item);
    },
    remove(email) {
      digest.clear();
      fs.rmSync(email ? dir(email) : root, { force: true, recursive: true });
    },
  };
};
