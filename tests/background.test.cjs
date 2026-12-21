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
  let now = start;
  const a = { email: "a@example.org", access: "fake", expiry: start + 60000 };
  const b = { email: "b@example.org" };
  const fixture = {
    encryptString: (s) => Buffer.from(s),
    decryptString: (b) => b.toString(),
  };
  const store = () => cache(root, fixture, () => now);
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
    now = start + 30 * day - 500;
    c.sweep([a]);
    assert.deepEqual(c.read([a]), [row(0)]);
    now += 500;
    c.sweep([a]);
    assert.equal(
      fs.readdirSync(path.join(root, fs.readdirSync(root)[0])).length,
      0,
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
  console.log(
    "Verified first preview at 6/40, ID-only polling, backoff, cancellation, 55 cached rows and 30-day expiry",
  );
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
