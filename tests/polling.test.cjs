const assert = require("node:assert/strict");
const { chromium } = require("playwright");

function mock() {
  const account = "me@example.org";
  const start = Date.now();
  const row = (mid, date) => ({
    id: account + "/" + mid,
    mid,
    account,
    name: "Sender " + mid,
    from: mid + "@example.org",
    to: account,
    subject: "Subject " + mid,
    body: "Body " + mid,
    date,
    inbox: true,
    unread: true,
    files: [],
  });
  let inbox = [row("a", start)];
  window.syncs = 0;
  window.asked = 0;
  window.modified = [];
  window.arrive = (mid) => {
    inbox = [row(mid, Date.now()), ...inbox];
  };
  window.mail = {
    state: async () => ({
      accounts: [account],
      prefs: { ai: true, auto: true },
    }),
    save: async () => {},
    sync: async () => {
      window.syncs++;
      if (window.broken) throw Error("Google 인증이 만료되었습니다.");
      return inbox;
    },
    modify: async (...args) => modified.push(args),
    trash: async () => {},
    // Classification can take minutes, or never answer.
    ai: () => {
      window.asked++;
      return new Promise((resolve) => (window.answer = resolve));
    },
    onCheck: (fn) => {
      window.check = fn;
      return () => {};
    },
  };
}

(async () => {
  const c = (await import("@sparticuz/chromium")).default;
  const browser = await chromium.launch({
    executablePath: await c.executablePath(),
    args: c.args,
  });
  try {
    const p = await browser.newPage();
    p.setDefaultTimeout(4000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.clock.install();
    await p.addInitScript(mock);
    await p.goto("file://" + process.cwd() + "/dist/Mello.html");
    await p.locator(".row").getByText("Subject a").waitFor();
    await p.waitForFunction(() => window.asked === 1);

    // A check still runs while classification is waiting for an answer.
    await p.evaluate(() => arrive("b"));
    await p.clock.fastForward(181000);
    await p.evaluate(() => window.check?.());
    await p.locator(".row").getByText("Subject b").waitFor();
    assert.equal(await p.evaluate(() => window.asked), 1);
    await p.getByText(/마지막 확인/).waitFor();

    // Mail that arrived meanwhile is classified afterwards.
    await p.evaluate(() => answer(["업무"]));
    await p.waitForFunction(() => window.asked === 2);
    assert.equal(await p.evaluate(() => modified[0][1]), "a");
    await p.evaluate(() => answer(["개인"]));
    await p.waitForFunction(() => modified.length === 2);
    assert.equal(await p.evaluate(() => modified[1][1]), "b");

    // A failed background check is visible, and the next success clears it.
    await p.clock.fastForward(40000);
    await p.evaluate(() => {
      window.broken = true;
      check();
    });
    await p.getByText(/새 메일을 확인하지 못했습니다/).waitFor();
    await p.getByText(/Google 인증이 만료되었습니다/).waitFor();
    await p.clock.fastForward(40000);
    await p.evaluate(() => {
      window.broken = false;
      arrive("c");
      check();
    });
    await p.locator(".row").getByText("Subject c").waitFor();
    assert.equal(await p.getByText(/새 메일을 확인하지 못했습니다/).count(), 0);
    assert.deepEqual(errors, []);
    console.log("Checks continue during classification and report failures");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
