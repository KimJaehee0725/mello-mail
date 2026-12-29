const assert = require("node:assert/strict");
const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const monitor = require("../src/main/background.cjs");
const gmail = require("../src/main/gmail.cjs");
const cache = require("../src/main/inbox-cache.cjs");
async function test() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mello-cache-"));
  const day = 86400000,
    start = Date.now();
  const a = { email: "a@example.org", access: "fake", expiry: start + 60000 };
  const b = { email: "b@example.org" };
  const fixture = {
    encryptString: (s) => Buffer.from(s),
    decryptString: (b) => b.toString(),
  };
  const store = (max) => cache(root, fixture, max);
  const row = (i, account = a.email) => ({
    id: account + "/" + i,
    mid: String(i),
    account,
    body: "body" + i,
    inbox: true,
    date: start - i * 1000,
  });
  try {
    const c = store();
    c.update(
      a.email,
      Array.from({ length: 40 }, (_, i) => row(i + 15)),
    );
    c.update(
      a.email,
      Array.from({ length: 40 }, (_, i) => row(i)),
    );
    c.update(b.email, [row(1, b.email)]);
    const first = store().read([a]);
    assert.equal(first.length, 40);
    const next = c.read(
      [a],
      first.map((x) => x.id),
    );
    assert.equal(next.length, 15);
    assert.equal(next.at(-1).body, "body54");
    c.patch(a.email, "53", [], ["INBOX"]);
    assert.equal(c.read([a], [], 100).length, 54);
    c.forgetMessage(a.email, "54");
    assert(
      !store()
        .read([a], [], 100)
        .some((x) => x.mid === "54"),
    );
    assert.equal(c.read([b]).length, 1);
    c.remove(b.email);
    assert.equal(c.read([b]).length, 0);
    // Every folder is stored, and mail does not expire with age.
    const sent = {
      ...row(400, a.email),
      inbox: false,
      sent: true,
      date: start - 400 * day,
    };
    c.update(a.email, [sent], [sent], "sent");
    assert.deepEqual(store().read([a], [], 40, "sent"), [sent]);
    assert.equal(c.read([a], [], 100).length, 53);
    assert.deepEqual(
      c.read([a], [], 40, "archive").map((x) => x.mid),
      ["53"],
    );
    c.patch(a.email, "400", ["STARRED"], [], "업무");
    for (const folder of ["sent", "star", "업무"])
      assert.equal(store().read([a], [], 40, folder)[0].mid, "400");
    assert.equal(c.read([a], [], 40, "개인").length, 0);
    assert.equal(c.lookup(a.email)("400").label, "업무");
    assert.equal(c.lookup(a.email)("nope"), undefined);
    // Spam stays out of every other folder until it is moved back.
    c.append([{ ...row(5000), inbox: false, spam: true, star: true }]);
    assert.equal(c.read([a], [], 40, "spam")[0].mid, "5000");
    for (const folder of ["archive", "star", "inbox"])
      assert(!c.read([a], [], 100, folder).some((x) => x.mid === "5000"));
    c.patch(a.email, "5000", ["INBOX"], ["SPAM"]);
    assert.equal(c.read([a], [], 40, "spam").length, 0);
    assert(c.read([a], [], 100).some((x) => x.mid === "5000"));
    c.forgetMessage(a.email, "5000");
    // A message that left a folder in Gmail leaves it here too.
    c.update(a.email, [], [], "sent");
    assert.equal(c.read([a], [], 40, "sent").length, 0);
    // Records from earlier versions hold inbox mail and have no folder flags.
    const folder = path.join(root, fs.readdirSync(root)[0]);
    const old = fs.readdirSync(folder).find((name) => name.endsWith("-i"));
    fs.renameSync(path.join(folder, old), path.join(folder, old.slice(0, -2)));
    assert.equal(store().read([a], [], 100).length, 53);
    // The oldest mail makes room once an account reaches its limit.
    store(10).sweep([a]);
    assert.deepEqual(
      c.read([a], [], 100).map((x) => x.mid),
      Array.from({ length: 10 }, (_, i) => String(i)),
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
  let ids = ["a", "b"],
    notices = 0,
    task,
    delay,
    fail = false;
  global.fetch = async (url) => {
    if (fail) throw Error("offline");
    assert(url.endsWith("fields=messages(id)"));
    return Response.json({ messages: ids.map((id) => ({ id })) });
  };
  const accounts = [a, { ...a }];
  const m = monitor({
    accounts: () => accounts,
    check: gmail.check,
    notify: () => notices++,
    schedule: (fn, ms) => {
      task = fn;
      delay = ms;
    },
  });
  await m.start(5);
  assert.equal(delay, 300000);
  ids = ["b", "c"];
  await task();
  assert.equal(notices, 0);
  ids.unshift("new");
  await task();
  await task();
  assert.equal(notices, 1);
  fail = true;
  await task();
  assert.equal(delay, 600000);
  fail = false;
  ids.unshift("later");
  const pending = task();
  m.stop();
  await pending;
  assert.equal(notices, 1);
  // One failing account does not slow down checks for the other.
  const half = monitor({
    accounts: () => [{ ok: true }, {}],
    check: async (x) => {
      if (!x.ok) throw Error("expired");
      return { cursor: [], changed: false };
    },
    notify: () => {},
    schedule: (_, ms) => (delay = ms),
  });
  await half.start(5);
  assert.equal(delay, 300000);
  half.stop();
  let bodies = 0;
  global.fetch = async (url) => {
    if (url.includes("messages?"))
      return Response.json({
        messages: Array.from({ length: 40 }, (_, i) => ({ id: String(i) })),
      });
    if (url.endsWith("labels")) return Response.json({ labels: [] });
    bodies++;
    return Response.json({
      id: url.split("/").at(-1),
      internalDate: start,
      labelIds: ["INBOX"],
      payload: {},
    });
  };
  let firstBatch;
  await gmail.sync(a, "inbox", () => (firstBatch = bodies));
  assert.equal(firstBatch, 6);
  assert.equal(bodies, 40);
  const extra = await gmail.older(a, new Set([row(0).id]));
  assert.equal(extra.length, 39);
  assert.equal(bodies, 79);
  // Stored bodies are reused. Only their labels are requested again.
  const urls = [];
  global.fetch = async (url) => {
    urls.push(url);
    if (url.includes("messages?"))
      return Response.json({ messages: [{ id: "new" }, { id: "old" }] });
    if (url.endsWith("labels")) return Response.json({ labels: [] });
    if (url.includes("threads/"))
      return Response.json({ messages: [{ id: "old", labelIds: ["SENT"] }] });
    return Response.json({
      id: url.includes("/old") ? "old" : "new",
      internalDate: start,
      labelIds: ["SENT", "STARRED"],
      payload: {},
    });
  };
  const saved = { ...row("old"), date: 1, unread: true, body: "kept" };
  const known = (mid) => (mid === "old" ? saved : undefined);
  const mixed = await gmail.sync(a, "sent", null, undefined, known);
  assert.deepEqual(
    [mixed[1].body, mixed[1].unread, mixed[1].star, mixed[1].inbox],
    ["kept", false, true, false],
  );
  assert(urls.some((x) => x.endsWith("messages/new")));
  assert(urls.some((x) => /messages\/old\?format=minimal/.test(x)));
  urls.length = 0;
  const [reply] = await gmail.thread(a, "t", known);
  assert.equal(reply.body, "kept");
  assert(!urls.some((x) => x.includes("format=full")));
  console.log(
    "Verified first preview at 6/40, ID-only polling, backoff, cancellation, every folder cached, and stored bodies reused",
  );
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
