const assert = require("node:assert/strict");
const { chromium } = require("playwright");
// 48x48 and 640x200 solid images keep layout checks independent of the network.
const svg = (w, h, color) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${color}"/></svg>`;

function mock() {
  const account = "me@example.org";
  const now = Date.now();
  const row = (mid, extra) => ({
    id: account + "/" + mid,
    mid,
    account,
    name: "Sender " + mid,
    from: mid + "@example.org",
    to: account,
    subject: "Subject " + mid,
    body: "Body " + mid,
    date: now - 1000 * mid.charCodeAt(0),
    inbox: true,
    files: [],
    ...extra,
  });
  const long = "김재희님, 다음 단계로 나아가세요. ".repeat(6);
  const html = `
    <table role="presentation" width="600"><tr>
      <td><a href="https://example.org/home"><img src="https://img.example/logo.png" width="120" height="30" alt="Brand"></a></td>
      <td><a href="https://example.org/a"><img src="http://img.example/avatar.png" width="48" height="48" alt="Avery"></a></td>
      <td>${long}</td></tr></table>
    <p><img src="https://img.example/wide.png" alt="Banner"></p>
    <p><img src="https://img.example/missing.png" alt="Missing chart"></p>
    <p><img src="cid:logo%40x" alt="Embedded logo"></p>
    <img src="https://track.example/open.gif" width="1" height="1" alt="">
    <img src="https://track.example/hidden.gif" style="display:none">
    <img src="https://track.example/style.gif" style="width:1px;height:1px">
    <a href="mailto:Help%40example.org?subject=x">문의하기</a>`;
  window.calls = [];
  let inbox = [
    row("a", {
      bodyHtml: html,
      unread: true,
      files: [
        { name: "logo.png", size: 90, id: "f1", cid: "logo@x" },
        { name: "report.pdf", size: 2048, id: "f2" },
      ],
    }),
    row("b", { unread: true }),
    row("c", { thread: "tc" }),
  ];
  const log =
    (name, value) =>
    async (...args) => {
      calls.push([name, ...args]);
      return value;
    };
  window.arrive = () => {
    inbox = [
      row("z", {
        unread: true,
        date: Date.now() + 5000,
        files: [{ name: "photo.png", size: 90, id: "p1" }],
      }),
      ...inbox,
    ];
  };
  window.mail = {
    state: async () => ({
      accounts: [account],
      prefs: JSON.parse(localStorage.prefs || "{}"),
    }),
    save: async (prefs) => {
      localStorage.prefs = JSON.stringify(prefs);
    },
    sync: async (_, folder) => {
      calls.push(["sync", folder]);
      const snapshot = inbox;
      if (window.pauseSync) {
        await new Promise((resolve) => (window.resumeSync = resolve));
        return snapshot;
      }
      if (folder === "spam")
        return [
          row("s", {
            inbox: false,
            spam: true,
            star: true,
            thread: "ts",
            bodyHtml: '<p>Win</p><img src="https://img.example/spam.png">',
          }),
        ];
      return folder === "업무"
        ? [row("w", { label: "업무", inbox: false })]
        : inbox;
    },
    modify: log("modify"),
    trash: log("trash"),
    // Gmail lists a file that the cached row does not know yet.
    thread: async () => {
      await new Promise((resolve) => setTimeout(resolve, 700));
      return [
        row("c", {
          thread: "tc",
          files: [{ name: "late.pdf", size: 7, id: "l" }],
        }),
      ];
    },
    send: log("send"),
    badge: log("badge"),
    arrived: log("arrived"),
    testNotice: async () => "script",
    older: log("older", []),
    image: log(
      "image",
      "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
    ),
    attach: log("attach", [{ id: "id-1", name: "견적서.xlsx", size: 5000 }]),
    attachDropped: async (files) => {
      calls.push(["dropped", files.length]);
      return [{ id: "id-2", name: files[0].name, size: files[0].size }];
    },
    search: async (_, terms) => {
      calls.push(["search", terms]);
      return [
        row("old", {
          subject: "Archived plan",
          inbox: false,
          date: new Date(2021, 3, 5).getTime(),
        }),
      ];
    },
    onCommand: (fn) => {
      window.command = fn;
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
    const p = await browser.newPage({ viewport: { width: 1390, height: 900 } });
    p.setDefaultTimeout(4000);
    const errors = [];
    const requests = [];
    const dialogs = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("dialog", (d) => {
      dialogs.push(d.message());
      d.accept();
    });
    await p.route(/^https?:/, (route) => {
      const url = route.request().url();
      requests.push(url);
      if (url.includes("missing")) return route.fulfill({ status: 404 });
      const [w, h] = url.includes("wide") ? [1600, 400] : [96, 96];
      return route.fulfill({
        contentType: "image/svg+xml",
        body: svg(w, h, "#2f7d68"),
      });
    });
    await p.addInitScript(mock);
    const calls = (name) =>
      p.evaluate((n) => window.calls.filter((x) => x[0] === n), name);
    const url = "file://" + process.cwd() + "/dist/Mello.html";
    await p.goto(url);

    // Images load on their own, over HTTPS, and never for trackers.
    const rich = p.locator(".mailRich");
    await rich.getByText("Missing chart").waitFor();
    await rich.locator('img[src^="data:"]').waitFor();
    await p.waitForFunction(
      () =>
        [...document.querySelectorAll(".mailRich img")].length === 4 &&
        [...document.querySelectorAll(".mailRich img")].every(
          (x) => x.naturalWidth > 0,
        ),
    );
    assert(
      requests.every((x) => x.startsWith("https://img.example/")),
      requests.join(),
    );
    assert.equal(new Set(requests).size, 4);
    const avatar = await rich
      .locator('img[src$="avatar.png"]')
      .evaluate((x) => x.getBoundingClientRect().width);
    assert.equal(avatar, 48);
    assert(
      await rich.locator('img[src$="wide.png"]').evaluate((x) => {
        const box = x.getBoundingClientRect();
        return (
          box.width <= x.closest(".body").clientWidth &&
          Math.abs(box.width / box.height - 4) < 0.1
        );
      }),
    );
    assert.equal((await calls("image"))[0][3].id, "f1");
    // The embedded logo is not listed again as an attachment.
    assert.equal(await p.locator(".files button").count(), 1);
    await p.screenshot({ path: "dist/Reader.png" });

    // A picture opens over the window, zooms and never triggers mail shortcuts.
    await p.setViewportSize({ width: 1010, height: 660 });
    await rich.locator('img[src$="wide.png"]').click();
    const viewer = p.locator(".imageViewer");
    const shown = viewer.locator(".imageArea img");
    const width = () => shown.evaluate((x) => x.getBoundingClientRect().width);
    await p.waitForFunction(
      () => document.querySelector(".imageArea img")?.style.width,
    );
    const fitted = await width();
    assert(fitted > 900 && fitted <= 1010, String(fitted));
    await p.screenshot({ path: "dist/Image.png" });
    await viewer.getByTitle("실제 크기로 보기").click();
    assert.equal(await width(), 1600);
    // A pinch zooms around the pointer.
    const under = () =>
      shown.evaluate((x) => {
        const box = x.getBoundingClientRect();
        return (300 - box.left) / box.width;
      });
    const before = await under();
    await p.mouse.move(300, 350);
    await p.keyboard.down("Control");
    await p.mouse.wheel(0, -40);
    await p.keyboard.up("Control");
    await p.waitForFunction(
      () =>
        document.querySelector(".imageArea img").getBoundingClientRect().width >
        2000,
    );
    assert(Math.abs((await under()) - before) < 0.01);
    // Dragging moves the enlarged picture and does not close the viewer.
    const scroll = () =>
      viewer.locator(".imageStage").evaluate((x) => x.scrollLeft);
    const left = await scroll();
    await p.mouse.down();
    await p.mouse.move(200, 350, { steps: 4 });
    await p.mouse.up();
    assert.equal(await scroll(), left + 100);
    await viewer.getByTitle("창에 맞추기").click();
    assert.equal(await width(), fitted);
    await p.evaluate(() => command("compose"));
    await p.keyboard.press("Escape");
    await viewer.waitFor({ state: "detached" });
    assert.equal(await p.locator(".editor").count(), 0);
    // Linked pictures keep their link. The button enlarges them instead.
    await p.setViewportSize({ width: 1390, height: 900 });
    await rich.locator('img[src$="wide.png"]').hover();
    await rich.getByTitle("이미지 크게 보기").click();
    await viewer.getByTitle("이미지 닫기").click();
    await viewer.waitFor({ state: "detached" });

    // A mail address opens the composer, and an untouched composer leaves no draft.
    await rich.getByRole("button", { name: "문의하기" }).click();
    await p.getByRole("button", { name: "받는 사람 편집" }).waitFor();
    assert.match(
      await p.locator(".recipientNames").innerText(),
      /Help@example.org/,
    );
    await p.getByTitle("임시 저장 후 닫기").click();
    await p.locator(".compose").click();
    await p.getByPlaceholder("받는 사람").waitFor();
    await p.getByTitle("임시 저장 후 닫기").click();
    const drafts = () =>
      p.evaluate(() =>
        Object.keys(JSON.parse(localStorage.prefs || "{}").live?.drafts || {}),
      );
    assert.equal((await drafts()).length, 1);

    // Forwarding keeps the layout, embedded images and files.
    await p.evaluate(() => command("forward"));
    await p.getByRole("heading", { name: "메일 전달" }).waitFor();
    assert.deepEqual(await p.locator(".attachments .clip").allInnerTexts(), [
      "report.pdf",
    ]);
    await p.getByRole("button", { name: "파일 첨부" }).click();
    await p.getByText("견적서.xlsx").waitFor();
    await p.locator(".editor").evaluate((el) => {
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(new File(["x"], "drop.txt"));
      for (const type of ["dragover", "drop"])
        el.dispatchEvent(
          new DragEvent(type, {
            bubbles: true,
            cancelable: true,
            dataTransfer,
          }),
        );
    });
    await p.getByText("drop.txt", { exact: true }).waitFor();
    await p.getByTitle("drop.txt 첨부 삭제").click();
    await p.getByPlaceholder("받는 사람").fill("team@example.org");
    await p.screenshot({ path: "dist/Forward.png" });
    await p.locator(".writing").fill("참고하세요");
    await p.locator(".writing").press("Control+Enter");
    await p.getByText("메일을 보냈습니다.").waitFor();
    const [, , forwarded] = (await calls("send"))[0];
    assert.equal(forwarded.subject, "Fwd: Subject a");
    assert.deepEqual(
      forwarded.attachments.map((x) => [
        x.name,
        x.cid,
        x.source?.file.id,
        x.id,
      ]),
      [
        ["logo.png", "logo@x", "f1", "original-0"],
        ["report.pdf", undefined, "f2", "original-1"],
        ["견적서.xlsx", undefined, undefined, "id-1"],
      ],
    );
    assert.match(
      forwarded.html,
      /참고하세요[\s\S]*From: Sender a &lt;a@example.org&gt;[\s\S]*<table/,
    );
    assert.match(forwarded.html, /src="cid:logo%40x"/);
    assert.match(
      forwarded.text,
      /참고하세요\n\n-+ Forwarded message -+\nFrom: Sender a/,
    );
    assert.match(dialogs.at(-1), /첨부 report.pdf, 견적서.xlsx/);

    // Replies can carry the original. A missing attachment is pointed out.
    await p.locator(".row").nth(1).click();
    await p.evaluate(() => command("reply"));
    await p.locator(".writing").fill("첨부 확인 부탁드립니다");
    assert.equal(
      await p
        .getByRole("button", { name: "원문 포함" })
        .getAttribute("aria-pressed"),
      "true",
    );
    await p.locator(".sendbar .primary").click();
    await p.waitForFunction(
      () => window.calls.filter((x) => x[0] === "send").length === 2,
    );
    assert.match(dialogs.at(-1), /첨부파일이 없습니다/);
    const reply = (await calls("send"))[1][2];
    assert.match(reply.text, /님이 작성:\n> Body b$/);
    assert.match(reply.html, /<blockquote[^>]*>.*Body b/);

    // Original files follow a reply once someone new receives it.
    await p.locator(".row").nth(0).click();
    await p.evaluate(() => command("reply"));
    const original = p.getByRole("button", { name: "원본 첨부 1" });
    assert.equal(await original.getAttribute("aria-pressed"), "false");
    assert.equal(await p.locator(".attachments .clip").count(), 0);
    await p.getByText("본문 이미지 1개 포함").waitFor();
    await p.getByRole("button", { name: "참조 · 숨은 참조" }).click();
    await p.getByPlaceholder("참조", { exact: true }).fill("new@example.org");
    await p.locator(".writing").fill("함께 보세요");
    await p.locator(".attachments").getByText("report.pdf").waitFor();
    assert.equal(await original.getAttribute("aria-pressed"), "true");
    await p.getByTitle("report.pdf 첨부 삭제").click();
    assert.equal(await p.locator(".attachments .clip").count(), 0);
    await original.click();
    await original.click();
    await p.locator(".attachments").getByText("report.pdf").waitFor();
    await p.locator(".editor").screenshot({ path: "dist/Reply.png" });
    await p.locator(".sendbar .primary").click();
    await p.waitForFunction(
      () => window.calls.filter((x) => x[0] === "send").length === 3,
    );
    const carried = (await calls("send"))[2][2];
    assert.deepEqual(
      carried.attachments.map((x) => [x.name, x.cid, x.source.file.id]),
      [
        ["logo.png", "logo@x", "f1"],
        ["report.pdf", undefined, "f2"],
      ],
    );
    assert.match(carried.html, /<blockquote[\s\S]*src="cid:logo%40x"/);
    assert.match(dialogs.at(-1), /첨부 report.pdf/);

    // Sending waits for the complete list when the cached row is stale.
    await p.locator(".row").nth(2).click();
    await p.evaluate(() => command("forward"));
    await p.getByPlaceholder("받는 사람").fill("team@example.org");
    await p.locator(".writing").fill("전달합니다");
    await p.locator(".sendbar .primary").click();
    await p.waitForFunction(
      () => window.calls.filter((x) => x[0] === "send").length === 4,
    );
    assert.deepEqual(
      (await calls("send"))[3][2].attachments.map((x) => x.name),
      ["late.pdf"],
    );
    await p.evaluate(() => command("unread"));
    await p.locator(".row.unread").waitFor();
    await p.locator(".row").nth(1).click();

    // Archive can be undone, one at a time or in bulk.
    await p.evaluate(() => command("archive"));
    await p.getByText("1통을 보관했습니다.").waitFor();
    assert.equal(await p.locator(".row").count(), 2);
    await p.getByRole("button", { name: "실행 취소" }).click();
    await p.waitForFunction(
      () => document.querySelectorAll(".row").length === 3,
    );
    await p.getByRole("button", { name: "선택", exact: true }).click();
    await p.getByLabel("목록 전체").check();
    await p.getByTitle("선택한 메일 읽음 상태 전환").click();
    await p.waitForFunction(() => !document.querySelector(".row.unread"));
    await p.getByLabel("목록 전체").check();
    await p.getByTitle("선택한 메일 보관").click();
    await p.getByText("3통을 보관했습니다.").waitFor();
    await p.getByRole("button", { name: "실행 취소" }).click();
    await p.waitForFunction(
      () => document.querySelectorAll(".row").length === 3,
    );
    await p.getByRole("button", { name: "선택 종료" }).click();

    // A sync that started earlier cannot bring an archived message back.
    await p.evaluate(() => {
      window.pauseSync = true;
      command("refresh");
    });
    await p.waitForFunction(() => window.resumeSync);
    await p.evaluate(() => command("archive"));
    await p.getByText("1통을 보관했습니다.").waitFor();
    await p.evaluate(() => {
      window.pauseSync = false;
      resumeSync();
    });
    await p.locator('[title="새로고침"] .spin').waitFor({ state: "detached" });
    assert.equal(await p.locator(".row").count(), 2);
    await p.getByRole("button", { name: "실행 취소" }).click();
    await p.waitForFunction(
      () => document.querySelectorAll(".row").length === 3,
    );

    // Search reaches mail that was never loaded.
    await p.getByPlaceholder("메일 검색").fill("plan");
    assert.equal(await p.locator(".row").count(), 0);
    await p.getByPlaceholder("메일 검색").press("Enter");
    await p.getByRole("heading", { name: "Gmail 검색 결과" }).waitFor();
    assert.match(await p.locator(".row").innerText(), /2021년 4월 5일/);
    assert.equal((await calls("search"))[0][1].text, "plan");
    await p.locator(".row").getByTitle("별표 표시").click();
    await p.locator(".row").getByTitle("별표 해제").waitFor();
    await p.getByTitle("검색 지우기").click();
    assert.equal(await p.locator(".row").count(), 3);

    // Labels sync from Gmail, and arrivals after the first sync are announced.
    await p.getByRole("button", { name: "업무", exact: true }).click();
    await p.getByText("Subject w").first().waitFor();
    assert.equal((await calls("arrived")).length, 0);
    await p.evaluate(() => arrive());
    await p.locator("nav button").first().click();
    await p.getByText("Subject z").first().waitFor();
    assert.deepEqual(await calls("arrived"), [["arrived", 1]]);
    assert((await calls("badge")).at(-1)[1] > 0);
    await p.locator(".row").first().focus();
    await p.keyboard.press("ArrowDown");
    assert.match(await p.locator(".row.selected").innerText(), /Subject a/);

    // An attached picture opens without saving it first.
    await p.locator(".row").getByText("Subject z").click();
    await p.getByTitle("photo.png 크게 보기").click();
    await shown.waitFor();
    assert.equal((await calls("image")).at(-1)[3].id, "p1");
    await p.keyboard.press("Escape");
    await viewer.waitFor({ state: "detached" });

    // Spam has its own folder, loads no images and can be moved back.
    requests.length = 0;
    await p.locator("nav button").getByText("스팸함").click();
    await p.locator(".row").getByText("Subject s").click();
    await p.getByText("스팸으로 분류된 메일입니다.").waitFor();
    await p.getByRole("button", { name: "이미지 표시" }).waitFor();
    assert.deepEqual(requests, []);
    await p.screenshot({ path: "dist/Spam.png" });
    await p.locator("nav button").getByText("별표편지함").click();
    assert.equal(await p.locator(".row").getByText("Subject s").count(), 0);
    await p.locator("nav button").getByText("스팸함").click();
    await p.locator(".row").getByText("Subject s").click();
    await p.locator(".spamNote button").click();
    await p.getByText("스팸이 아닌 메일 1통").waitFor();
    assert.deepEqual((await calls("modify")).at(-1).slice(2, 5), [
      "s",
      ["INBOX"],
      ["SPAM"],
    ]);
    assert.equal(await p.locator(".row").count(), 0);
    await p.getByRole("button", { name: "실행 취소" }).click();
    await p.locator(".row").getByText("Subject s").waitFor();
    await p.evaluate(() => command("settings"));
    await p.getByRole("button", { name: "알림 시험하기" }).click();
    await p.getByText(/스크립트 편집기에서 허용/).waitFor();
    await p.getByText(/스크립트 편집기에서 허용/).scrollIntoViewIfNeeded();
    await p.screenshot({ path: "dist/Notice.png" });
    await p.getByTitle("닫기", { exact: true }).click();

    // Turning images off stops every request until the reader asks.
    await p.evaluate(() => command("settings"));
    await p.getByLabel("외부 이미지 자동 표시").uncheck();
    requests.length = 0;
    await p.reload();
    await p.getByRole("button", { name: "이미지 표시" }).waitFor();
    await rich.getByText("Banner").waitFor();
    await p.waitForTimeout(300);
    assert.deepEqual(requests, []);
    assert.equal(await rich.locator("img").count(), 0);
    await p.getByRole("button", { name: "이미지 표시" }).click();
    await rich.locator('img[src$="wide.png"]').waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "Images, forwarding, attachments, search, undo and commands passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
