const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const create = require("../src/main/outbox.cjs");

async function queue() {
  let clock = 1000000;
  let wake, wait, disk;
  let connected = true;
  let deliver = async () => ({});
  const sent = [];
  const done = [];
  const items = [];
  const open = (items) =>
    create({
      items,
      persist: () => (disk = JSON.stringify(items)),
      deliver: async (account, mail, files) => {
        sent.push([account, mail.subject, files]);
        return deliver();
      },
      resolve: async (list = []) => {
        if (list.includes("missing")) throw Error("missing file");
        return list;
      },
      online: () => connected,
      finished: (x) => done.push(x),
      now: () => clock,
      schedule: (fn, ms) => {
        wake = fn;
        wait = ms;
      },
    });
  const box = open(items);
  const minute = 60000;
  const mail = (subject, attachments) => ({ subject, attachments });
  const first = await box.add("a", mail("one", ["f"]), {
    delay: 3 * minute,
    draft: { id: "d1" },
  });
  assert.equal(first.due, clock + 3 * minute);
  assert.equal(wait, 30000);
  assert.match(disk, /"one"/);
  assert(!("mail" in box.list()[0]));
  clock += 3 * minute - 1;
  await wake();
  assert.equal(sent.length, 0);
  // Cancelling returns the draft and nothing is sent.
  assert.deepEqual(box.cancel(first.id), { id: "d1" });
  clock += minute;
  await wake();
  assert.equal(sent.length, 0);
  assert.throws(() => box.cancel(first.id), /이미/);

  await box.add("a", mail("two", ["f"]), { delay: minute, draft: {} });
  const later = await box.add("b", mail("three"), {
    at: clock + 60 * minute,
    draft: { id: "d3" },
  });
  assert.equal(box.delayed().length, 1);
  clock += minute;
  connected = false;
  await wake();
  assert.equal(sent.length, 0);
  assert.equal(wait, 15000);
  connected = true;
  // Two overlapping wake-ups still send once.
  await Promise.all([wake(), wake()]);
  assert.deepEqual(sent, [["a", "two", ["f"]]]);
  assert.equal(items.length, 1);

  // A failure stays visible and is never retried without the user.
  deliver = async () => {
    throw Error("rejected");
  };
  clock += 60 * minute;
  await wake();
  assert.equal(done.at(-1).error, "rejected");
  assert.equal(box.list()[0].error, "rejected");
  clock += 60 * minute;
  await wake();
  assert.equal(sent.length, 2);
  deliver = async () => ({ rejectedCount: 1 });
  await box.sendNow(later.id);
  assert.equal(done.at(-1).result.rejectedCount, 1);
  assert.equal(items.length, 0);

  for (const options of [
    { at: clock },
    { at: NaN },
    { delay: 0 },
    { delay: NaN },
  ])
    await assert.rejects(box.add("a", mail("x"), options), /지금 이후/);
  await assert.rejects(
    box.add("a", mail("x", ["missing"]), { delay: minute }),
    /missing file/,
  );
  assert.equal(items.length, 0);

  // Quitting during delivery leaves an unknown result, so nothing is resent.
  let finish;
  deliver = () => new Promise((resolve) => (finish = resolve));
  await box.add("a", mail("crash"), { delay: minute, draft: {} });
  await box.add("a", mail("overdue"), { at: clock + 2 * minute, draft: {} });
  clock += minute;
  const pending = wake();
  const saved = JSON.parse(disk);
  assert.throws(() => box.cancel(items[0].id), /이미/);
  finish({});
  await pending;
  deliver = async () => ({});
  sent.length = 0;
  clock += 600 * minute;
  const restarted = open(saved);
  restarted.start();
  await wake();
  assert.deepEqual(
    sent.map((x) => x[1]),
    ["overdue"],
  );
  assert.match(restarted.list()[0].error, /보낸편지함을 확인/);
  await restarted.add("b", mail("flush"), { delay: minute, draft: {} });
  connected = false;
  assert.equal(await restarted.flush(), false);
  connected = true;
  assert.equal(await restarted.flush(), true);
  assert.equal(sent.at(-1)[1], "flush");
  restarted.forget("a");
  assert.equal(saved.length, 0);
}

function mock() {
  const account = "me@example.org";
  const row = (mid, extra) => ({
    id: account + "/" + mid,
    mid,
    account,
    name: "Sender " + mid,
    from: mid + "@example.org",
    to: account,
    subject: "Subject " + mid,
    body: "Body " + mid,
    date: Date.now() - 60000,
    files: [],
    ...extra,
  });
  const stored = {
    inbox: [row("a", { inbox: true })],
    sent: [row("s", { sent: true })],
  };
  window.calls = [];
  let items = JSON.parse(localStorage.items || "[]");
  let receive;
  window.push = (next, done) => {
    items = next;
    localStorage.items = JSON.stringify(items);
    receive({ items, done });
  };
  window.finish = (error) =>
    push(
      error ? items.map((x) => ({ ...x, error })) : [],
      error ? { error } : { result: {} },
    );
  window.mail = {
    state: async () => ({
      accounts: [account],
      outbox: items,
      prefs: JSON.parse(localStorage.prefs || "{}"),
    }),
    save: async (prefs) => {
      localStorage.prefs = JSON.stringify(prefs);
    },
    local: async (folder) => stored[folder] || [],
    // Gmail never answers here, so only stored mail can appear.
    sync: () => new Promise(() => {}),
    older: async (...args) => {
      calls.push(["older", ...args]);
      return [];
    },
    modify: async () => {},
    badge: async () => {},
    send: async (...args) => {
      calls.push(["send", ...args]);
    },
    queue: async (from, mail, options) => {
      calls.push(["queue", from, mail, options]);
      const item = {
        id: "q" + calls.length,
        account: from,
        draft: options.draft,
        scheduled: !!options.at,
        due: options.at || Date.now() + options.delay,
      };
      push([...items, item]);
      return item;
    },
    unqueue: async (id) => {
      const { draft } = items.find((x) => x.id === id);
      push(items.filter((x) => x.id !== id));
      return draft;
    },
    sendNow: async (id) => {
      calls.push(["sendNow", id]);
    },
    onOutbox: (fn) => {
      receive = fn;
      return () => {};
    },
  };
}

async function screens() {
  const c = (await import("@sparticuz/chromium")).default;
  const browser = await chromium.launch({
    executablePath: await c.executablePath(),
    args: c.args,
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1390, height: 900 } });
    p.setDefaultTimeout(4000);
    const errors = [];
    const dialogs = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("dialog", (d) => {
      dialogs.push(d.message());
      d.accept();
    });
    await p.addInitScript(mock);
    await p.goto("file://" + process.cwd() + "/dist/Mello.html");
    const calls = (name) =>
      p.evaluate((n) => window.calls.filter((x) => x[0] === n), name);
    const nav = (name) => p.locator("nav button").filter({ hasText: name });

    // Stored mail opens without waiting for Gmail.
    await p.locator(".row").getByText("Subject a").waitFor();
    await nav("보낸편지함").click();
    await p.locator(".row").getByText("Subject s").waitFor();
    await p.getByRole("button", { name: "이전 메일 더 보기" }).click();
    await p.getByText("이 편지함의 메일을 모두 불러왔습니다.").waitFor();
    assert.deepEqual((await calls("older"))[0].slice(1), [
      "",
      ["me@example.org/s"],
      "sent",
    ]);
    await nav("받은편지함").click();

    // Send waits three minutes by default and can be taken back.
    await p.locator(".reply").click();
    await p.locator(".writing").fill("첫 답장");
    await p.locator(".sendbar .primary").click();
    await p.getByText("3분 뒤에 보냅니다.").waitFor();
    assert.match(dialogs.at(-1), /3분 뒤 전송/);
    const [, from, mail, options] = (await calls("queue"))[0];
    assert.equal(from, "me@example.org");
    assert.match(mail.text, /^첫 답장/);
    assert.equal(options.delay, 180000);
    assert.equal((await calls("send")).length, 0);
    assert.match(await nav("보낼 편지함").innerText(), /1/);
    await p.getByRole("button", { name: "보내기 취소", exact: true }).click();
    await p.locator(".writing").getByText("첫 답장").waitFor();
    assert.equal(await nav("보낼 편지함").count(), 0);

    // Scheduling keeps the chosen time.
    await p.getByTitle("보내기 예약").click();
    await p.locator(".editor").screenshot({ path: "dist/Schedule.png" });
    await p.getByLabel("보낼 날짜와 시각").fill("2020-01-01T08:00");
    await p.evaluate(() => {
      document.querySelector(".schedule form").noValidate = true;
    });
    await p.getByRole("button", { name: "이 시각에 예약" }).click();
    await p.getByText("지금 이후의 시각을 선택해 주세요.").waitFor();
    await p.getByRole("button", { name: "내일 오전 8시" }).click();
    await p.waitForFunction(
      () => calls.filter((x) => x[0] === "queue").length === 2,
    );
    const { at } = (await calls("queue"))[1][3];
    const due = new Date(at);
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    assert.equal(due.toDateString(), tomorrow.toDateString());
    assert.equal(due.getHours(), 8);
    assert.match(dialogs.at(-1), /오전 8:00 전송 예약/);

    // Waiting mail survives a restart and shows why a delivery failed.
    await p.reload();
    await nav("보낼 편지함").click();
    await p.locator(".queuedMail").getByText("첫 답장").waitFor();
    assert.match(await p.locator(".row .snippet").innerText(), /예약/);
    await p.screenshot({ path: "dist/Outbox.png" });
    await p.evaluate(() => finish("주소를 찾을 수 없습니다."));
    await p.getByRole("button", { name: "다시 보내기" }).click();
    assert.equal((await calls("sendNow")).length, 1);
    await p.getByRole("button", { name: "보내기 취소하고 편집" }).click();
    await p.locator(".writing").getByText("첫 답장").waitFor();

    // The wait is a setting. Without it mail goes out at once.
    await p.locator(".settings").click();
    await p.getByLabel("보내기 취소 시간").selectOption("0");
    await p.locator(".modal").screenshot({ path: "dist/SendSettings.png" });
    await p.getByTitle("닫기", { exact: true }).click();
    await p.locator(".sendbar .primary").click();
    await p.getByText("메일을 보냈습니다.").waitFor();
    assert.equal((await calls("send")).length, 1);
    assert.equal((await calls("queue")).length, 0);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
(async () => {
  await queue();
  await screens();
  console.log("Delayed and scheduled sending, undo and stored folders passed");
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
