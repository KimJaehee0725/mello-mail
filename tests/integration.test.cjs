const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const gmail = require("../src/main/gmail.cjs");
async function test() {
  const { selectedModel, selectedEffort } = require("../src/main/ai.cjs");
  const models = {
    aiModel: "gpt-5.5",
    replyModel: "gpt-6.2-sol",
    labelsModel: "gpt-5.6-luna",
  };
  assert.equal(selectedModel(models, "reply"), models.replyModel);
  assert.equal(selectedModel(models, "labels"), models.labelsModel);
  assert.equal(selectedModel(models, "contact"), models.aiModel);
  assert.equal(
    selectedModel({ aiModel: models.aiModel }, "reply"),
    models.aiModel,
  );
  const efforts = {
    aiEffort: "medium",
    replyEffort: "xhigh",
    labelsModel: "other",
  };
  assert.equal(selectedEffort(efforts, "reply"), "xhigh");
  assert.equal(selectedEffort(efforts, "labels"), undefined);
  assert.equal(selectedEffort(efforts, "contact"), "medium");
  assert.equal(selectedEffort({ aiEffort: "low" }, "labels"), "low");
  const { replyAllAddresses } = require("../src/main/recipients.cjs");
  const addressed = replyAllAddresses(
    {
      account: "me@example.org",
      name: "Sender",
      from: "sender@example.org",
      replyTo: "replies@example.org",
      to: '"Last, First" <one@example.org>, ME@example.org',
      cc: "one@example.org, another@example.org, copy@example.org",
      bcc: "hidden@example.org",
    },
    ["another@example.org"],
  );
  assert.deepEqual(
    addressed.to.map((x) => x.address),
    ["replies@example.org", "one@example.org"],
  );
  assert.deepEqual(
    addressed.cc.map((x) => x.address),
    ["copy@example.org"],
  );
  const a = {
    access: "fake",
    expiry: Date.now() + 90000,
    email: "a@example.org",
  };
  const seen = [];
  global.fetch = async (url, options) => {
    seen.push([url, options.body && JSON.parse(options.body)]);
    const response = url.includes("messages?")
      ? { messages: [{ id: "m" }] }
      : url.endsWith("labels") && !options.body
        ? { labels: [] }
        : url.endsWith("messages/m")
          ? {
              id: "m",
              internalDate: 1,
              labelIds: ["INBOX"],
              payload: {
                headers: [
                  { name: "From", value: "Test <sender@example.org>" },
                  { name: "Reply-To", value: "reply@example.org" },
                  {
                    name: "To",
                    value: "First <first@example.org>, second@example.org",
                  },
                  {
                    name: "cC",
                    value: "=?UTF-8?B?7LC47KGw?= <copy@example.org>",
                  },
                  { name: "Cc", value: "team@example.org" },
                  { name: "Bcc", value: "hidden@example.org" },
                ],
                mimeType: "multipart/alternative",
                parts: [
                  {
                    mimeType: "text/plain",
                    body: {
                      data: Buffer.from(
                        "안녕하세요팀첫 문단둘째 문단----- Original Message -----From: SenderTo: Team<mailplugbody>",
                      ).toString("base64url"),
                    },
                  },
                  {
                    mimeType: "text/html",
                    body: {
                      data: Buffer.from(
                        '<table><tr><td>안녕하세요</td><td>팀</td></tr><tr><td><div style="white-space: pre-wrap">첫 문단\r\n\r\n둘째 문단</div></td></tr></table><img src="https://example.org"><div>----- Original Message -----<br>From: Sender<br>To: Team<br>Cc: Copy</div><mailplugbody><p>공유한 내용</p><p>원문 끝</p></mailplugbody>',
                      ).toString("base64url"),
                    },
                  },
                ],
              },
            }
          : { id: "label" };
    return { ok: true, json: async () => response };
  };
  const [m] = await gmail.sync(a, "inbox");
  assert.match(m.bodyHtml, /<table>/);
  assert.match(m.body, /^안녕하세요 팀\n첫 문단\n\n둘째 문단/);
  assert.match(
    m.body,
    /Original Message -----\nFrom: Sender\nTo: Team\nCc: Copy/,
  );
  assert.match(m.body, /공유한 내용\n\n원문 끝/);
  assert(!m.body.includes("mailplugbody"));
  assert.equal(m.to, "First <first@example.org>, second@example.org");
  assert.equal(m.cc, "참조 <copy@example.org>, team@example.org");
  assert.equal(m.bcc, undefined);
  assert.equal(
    gmail.unpack(
      {
        id: "text-fixture",
        payload: {
          mimeType: "text/plain",
          body: {
            data: Buffer.from("line one\r\n\r\nline two").toString("base64url"),
          },
        },
      },
      a.email,
      [],
    ).body,
    "line one\n\nline two",
  );
  const { htmlToText } = require("../src/main/message-text.cjs");
  assert.equal(
    htmlToText(
      '<div style="visibility: hidden">Preview</div><span hidden>Hidden</span>' +
        "<div>" +
        "\u034f ".repeat(30) +
        "</div><p>News content</p>",
    ),
    "News content",
  );
  assert.equal(m.replyTo, "reply@example.org");
  await gmail.modify(a, "m", [], ["UNREAD"]);
  assert.deepEqual(seen.at(-1)[1].removeLabelIds, ["UNREAD"]);
  await gmail.modify(a, "m", [], [], "업무");
  assert.deepEqual(seen.at(-1)[1].addLabelIds, ["label"]);
  await gmail.send(a, {
    to: [
      { name: "Reply Desk", address: m.replyTo },
      { name: "Second Person", address: "second@example.org" },
    ],
    cc: "Copy Desk <cc@example.org>",
    bcc: "Private Desk <hidden@example.org>",
    subject: "Re: Hello",
    text: "Hi",
    html: "<b>Hi</b>",
    thread: "thread",
  });
  const raw = Buffer.from(seen.at(-1)[1].raw, "base64url")
    .toString()
    .replace(/\r\n[ \t]+/g, " ");
  assert.match(
    raw,
    /^To: Reply Desk <reply@example.org>, Second Person <second@example.org>/m,
  );
  assert.match(raw, /^Cc: Copy Desk <cc@example.org>/m);
  assert.match(raw, /^Bcc: Private Desk <hidden@example.org>/m);
  assert.equal(seen.at(-1)[1].threadId, "thread");
  await gmail.trash(a, "m");
  assert.match(seen.at(-1)[0], /messages\/m\/trash$/);
  assert.deepEqual(seen.at(-1)[1], {});
  const c = (await import("@sparticuz/chromium")).default;
  const browser = await chromium.launch({
    executablePath: await c.executablePath(),
    args: c.args,
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1060, height: 690 } });
    p.setDefaultTimeout(4000);
    const newsletterUrl =
      "https://example.org/news/issue(7)?view=weekly&source=" +
      "a".repeat(260) +
      "%2B%2F%3D&topic=design";
    const padding = "\u034f \u00ad\u00a0".repeat(64);
    const unicodeWords = "👩‍💻 می‌روم a\u034f\u0301";
    const newsletterLink =
      "[주간 소식](" + newsletterUrl.replaceAll("&", "&amp;") + ")";
    const mockMail = ({ padding, unicodeWords, newsletterLink }) => {
      window.calls = [];
      window.mail = {
        state: async () => ({
          accounts: ["first@example.org", "second@example.org"],
          prefs: JSON.parse(localStorage.testPrefs || "null") || {
            ai: true,
            auto: true,
            remoteImages: false,
            live: {
              contacts: [{ name: "김민지", email: "named@example.org" }],
            },
          },
        }),
        save: async (prefs) => {
          localStorage.testPrefs = JSON.stringify(prefs);
        },
        sync: async (account) => [
          {
            name: account,
            from: "reply@example.org",
            account,
            mid: "123",
            id: account + "/123",
            thread: "thread-" + account,
            date: new Date(
              2026,
              0,
              account.startsWith("first") ? 9 : 8,
              23,
              59,
            ).getTime(),
            inbox: true,
            body:
              'test message\n<a style="display:inline-flex" href="https://example.org/feedback?one=1&amp;two=2"><span>😊&nbsp;</span> I&rsquo;m satisfied</a>&nbsp; <a href="javascript:bad()">Unsafe link</a>' +
              "\n" +
              padding +
              "\n" +
              newsletterLink +
              "\n" +
              unicodeWords +
              "\nhttps://example.org/ordinary." +
              "\n[허용되지 않는 주소](javascript:bad())",
            subject: "hello",
            files: [],
          },
        ],
        thread: async (account) => {
          const [row] = await window.mail.sync(account);
          return [
            {
              ...row,
              to:
                account + ', "Team, One" <team@example.org>, first@example.org',
              cc: "Copy Desk <copy@example.org>, Team Alias <TEAM@example.org>",
              bodyHtml: account.startsWith("first")
                ? `
              <h2 style="color:red;white-space:normal">Project update</h2>
              <p><strong>Schedule</strong> and <em>budget</em></p>
              <p><br></p><p>&nbsp;</p><p><span><br></span></p>
              <p>Next paragraph</p>
              <div style="display: none !important">Hidden preview text</div>
              <span hidden>Hidden attribute preview</span>
              <p>${padding}</p>
              <p>${newsletterLink} ${unicodeWords}</p>
              <code>[Example](https://example.org/code)</code>
              <a href="https://example.org/wrapped"><strong>[Existing](https://example.org/inner)</strong></a>
              <ul><li>One milestone</li><li>Two milestones</li></ul>
              <table><caption>Overview</caption><tr><th>Item</th><th>Count</th></tr>
                <tr><td>Tasks <img alt="Like" src="https://example.org/image/metric"></td><td>4</td></tr></table>
              <table><tr>${"<th>Planning</th>".repeat(9)}</tr></table>
              <pre><code>first line&#10;  indented line</code></pre>
              <a href="https://example.org/project">Project link</a>
              <a href="mailto:project@example.org">Mail contact</a>
              <img src="https://example.org/tracker.png" alt="Status illustration">
              <p><img src="https://example.org/image/diagram" alt="Right arrow"></p>
              <table><tr><td><a href="https://example.org/logo"><img src="https://example.org/logo.png" alt="email_logo.png"></a></td>
                <td><table><tr><td>Signature contact</td></tr></table></td></tr>
                <tr><td colspan="2"><table><tr><td><img src="https://example.org/icon.png" alt="icon.png"></td></tr></table></td></tr>
              </table>
              <table role="presentation"><tr>
                <td><a href="https://example.org/profile"><img alt="Avery Chen" src="https://example.org/image/profile"></a></td>
                <td><a href="https://example.org/profile"><strong>Avery</strong> Chen</a><br>Project lead</td>
              </tr><tr>
                <td><img alt="추천" src="https://example.org/image/reaction-1"></td>
                <td><img alt="공감" src="https://example.org/image/reaction-2"></td>
                <td><a href="https://example.org/reactions">123 · 댓글 7개</a></td>
              </tr><tr>
                <td><a href="https://example.org/articles">더 보기</a></td>
                <td><a href="https://example.org/articles"><img alt="Arrow indicating more content" src="https://example.org/image/arrow"></a></td>
              </tr><tr>
                <td><img aria-hidden="true" alt="Decorative divider" src="https://example.org/image/divider"></td>
              </tr><tr>
                <td><a href="https://example.org/portrait"><img alt="Avery Chen" src="https://example.org/image/portrait"></a></td>
                <td><span>Avery Chen</span><br>Portrait credit</td>
              </tr><tr>
                <td><a href="https://example.org/report"><img alt="Read the full report" src="https://example.org/image/report"></a></td>
              </tr></table>
              <form><input value="Field"></form>
              <blockquote><p>A prior message</p></blockquote>
              <div>----- Original Message -----<br>From: Sender</div>
              <mailplugbody><p>Forwarded section</p></mailplugbody>
            `
                : undefined,
              body:
                "First line\r\n\r\nSecond line<br>Third line\n" +
                row.body +
                "\n  ----- Original Message -----\nFrom: Sender\nTo: Team\nCc: Copy\n<mailplugbody>Forwarded text</mailplugbody>",
            },
          ];
        },
        modify: async (...args) => calls.push(args),
        trash: async (account, mid) => {
          calls.push(["trash", account, mid]);
          if (account.startsWith("second") && !window.retryTrash)
            throw Error("Fixture move failed");
        },
        ai: async (kind, data) => {
          window.lastAI = data;
          calls.push(kind);
          if (kind === "labels") return ["업무", "개인"];
          await new Promise((r) => setTimeout(r, 350));
          return "GPT reply";
        },
        send: async (...args) => calls.push(args),
        openLink: async (href) => calls.push(["link", href]),
        modelCatalog: async () => {
          if (window.failCatalog) throw new Error("offline");
          const model = (id, efforts, isDefault = false) => ({
            id,
            name: id,
            efforts,
            isDefault,
            defaultEffort: efforts[0],
          });
          if (window.alternateCatalog)
            return {
              signedIn: true,
              models: [model("account-specific", ["low"], true)],
            };
          return {
            signedIn: true,
            models: [
              model("gpt-6.2-sol", ["low", "medium"], true),
              model("gpt-6.3-astra", ["low", "xhigh"]),
              model("gpt-5.6-luna", ["minimal", "high"]),
            ],
          };
        },
        chooseDownloadFolder: async () => "/example/Attachments",
      };
    };
    await p.addInitScript(mockMail, { padding, unicodeWords, newsletterLink });
    await p.addInitScript(() => {
      if (!location.search) return;
      if (location.search === "?unread") {
        const accounts = ["inbox@example.org"];
        const unread = new Set(["a", "b"]);
        const row = (mid, subject, date) => ({
          id: accounts[0] + "/" + mid,
          mid,
          name: "Sender " + mid,
          from: "sender@example.org",
          account: accounts[0],
          inbox: true,
          unread: unread.has(mid),
          thread: mid === "a" ? "thread" : undefined,
          body: subject + " body",
          subject,
          date: Date.now() - date,
          files: [],
        });
        window.calls = [];
        window.mail = {
          state: async () => ({ accounts, prefs: {} }),
          sync: async () => {
            const snapshot = [
              row("a", "First unread", 2000),
              row("b", "Second unread", 3000),
            ];
            if (window.pauseSync)
              await new Promise((resolve) => {
                window.resumeSync = resolve;
              });
            return snapshot;
          },
          thread: async () => [
            row("a", "First unread", 2000),
            row("c", "Newer message in the conversation", 1000),
          ],
          modify: async (account, mid, add, remove) => {
            calls.push([account, mid, add, remove]);
            if (mid === "b" && !window.retryRead)
              throw Error("Read update failed");
            if (add.includes("UNREAD")) unread.add(mid);
            if (remove.includes("UNREAD")) unread.delete(mid);
          },
        };
        return;
      }
      const accounts = [];
      window.mail = {
        state: async () => ({ accounts, googleReady: false, prefs: {} }),
        configureGoogle: async () => ({ googleReady: true }),
        connect: async (data) => {
          if (location.search === "?imap") {
            if (
              !data ||
              data.email !== "person0@example.org" ||
              data.password !== "abcdefghijklmnop"
            )
              throw Error("Invalid mock app password");
            accounts.push(data.email);
            return { accounts: [...accounts], imapAccounts: [...accounts] };
          }
          accounts.push("person" + accounts.length + "@example.org");
          return { accounts: [...accounts] };
        },
        sync: async () => [],
      };
    });
    p.on("pageerror", console.error);
    const external = [];
    p.on("request", (request) => {
      if (request.url().startsWith("https://")) external.push(request.url());
    });
    await p.goto("file://" + process.cwd() + "/dist/Mello.html");
    await p.waitForFunction(
      () => document.querySelectorAll(".row .chip").length === 2,
    );
    await p.locator(".row").first().click();
    const rich = p.locator(".mailRich");
    await rich.getByRole("heading", { name: "Project update" }).waitFor();
    const newsletter = (body) =>
      body.getByRole("link", { name: "주간 소식", exact: true });
    async function checkNewsletter(body) {
      assert.equal(await newsletter(body).getAttribute("href"), newsletterUrl);
      const content = await body.innerText();
      assert(!content.includes(newsletterUrl));
      assert(!content.includes("\u034f \u00ad"));
      assert(content.includes(unicodeWords));
      assert.deepEqual(external, []);
    }
    await checkNewsletter(rich);
    assert(!/Hidden (preview|attribute)/.test(await rich.innerText()));
    assert.equal(await rich.locator("code").getByRole("link").count(), 0);
    assert.equal(
      await rich
        .getByRole("link", {
          name: "[Existing](https://example.org/inner)",
          exact: true,
        })
        .getAttribute("href"),
      "https://example.org/wrapped",
    );
    assert.equal(
      await rich.getByRole("cell", { name: "4", exact: true }).count(),
      1,
    );
    const tableScrolls = await rich
      .locator(".mailTable:not(.mailTableLayout)")
      .last()
      .evaluate(
        (el) =>
          el.scrollWidth > el.clientWidth &&
          getComputedStyle(el).overflowX === "auto",
      );
    assert(tableScrolls);
    assert.equal(await rich.getByRole("listitem").count(), 2);
    assert.equal(
      await rich.locator("pre").innerText(),
      "first line\n  indented line",
    );
    assert.equal(await rich.locator("img, form, input, [style]").count(), 0);
    assert.equal(
      await rich.getByRole("link", { name: "Mail contact" }).count(),
      0,
    );
    assert(await rich.getByText("Status illustration").isVisible());
    assert(await rich.getByText("Right arrow", { exact: true }).isVisible());
    assert.equal(
      await rich.getByText("email_logo.png", { exact: true }).count(),
      0,
    );
    assert.equal(await rich.getByText("icon.png", { exact: true }).count(), 0);
    assert.equal(
      await rich.locator('a[href="https://example.org/logo"]').count(),
      0,
    );
    assert.equal(await rich.locator(".mailTableLayout").count(), 3);
    const digest = rich
      .locator(".mailTableLayout")
      .filter({ hasText: "Project lead" });
    assert.equal(
      await digest.locator('a[href="https://example.org/profile"]').count(),
      1,
    );
    assert.equal(await digest.locator("tr").first().locator("td").count(), 1);
    assert.deepEqual(await digest.locator(".mailImageAlt").allTextContents(), [
      "Avery Chen",
      "Read the full report",
    ]);
    assert.equal(
      await digest
        .getByRole("link", { name: "Avery Chen" })
        .last()
        .getAttribute("href"),
      "https://example.org/portrait",
    );
    assert(
      await digest.getByRole("link", { name: "123 · 댓글 7개" }).isVisible(),
    );
    assert(
      await digest
        .getByRole("link", { name: "더 보기", exact: true })
        .isVisible(),
    );
    assert.equal(
      await digest.locator('a[href="https://example.org/articles"]').count(),
      1,
    );
    assert(
      await rich
        .getByRole("region", { name: "메일 표" })
        .first()
        .getByText("Like", { exact: true })
        .isVisible(),
    );
    assert.equal(
      await rich
        .getByText("Signature contact", { exact: true })
        .evaluate((el) => getComputedStyle(el).borderTopWidth),
      "0px",
    );
    assert.equal(
      await rich
        .getByRole("cell", { name: "4", exact: true })
        .evaluate((el) => getComputedStyle(el).borderTopWidth),
      "1px",
    );
    const gap = await rich
      .getByText("Next paragraph", { exact: true })
      .evaluate(
        (el) =>
          el.getBoundingClientRect().top -
          el.previousElementSibling.getBoundingClientRect().bottom,
      );
    assert(gap > 0 && gap < 20);
    const quotes = rich.locator("summary");
    assert.equal(await quotes.count(), 2);
    assert(!(await rich.getByText("A prior message").isVisible()));
    await quotes.first().click();
    assert(await rich.getByText("A prior message").isVisible());
    assert(!(await rich.getByText("Forwarded section").isVisible()));
    await quotes.last().click();
    assert(await rich.getByText("Forwarded section").isVisible());
    await rich.getByRole("link", { name: "Project link" }).click();
    assert.deepEqual(
      await p.evaluate(() => calls.find((x) => x[0] === "link")),
      ["link", "https://example.org/project"],
    );
    assert.deepEqual(external, []);
    await p.getByLabel("본문 글자 크기").selectOption("large");
    assert.equal(
      await rich.evaluate((el) => getComputedStyle(el).fontSize),
      "18px",
    );
    assert.equal(
      await p.evaluate(() => JSON.parse(localStorage.testPrefs).readingSize),
      "large",
    );
    await p.getByRole("button", { name: "텍스트 보기" }).click();
    const plain = p.locator(".mailPlain");
    await checkNewsletter(plain);
    assert.match(await plain.innerText(), /Unsafe link\n주간 소식\n/);
    assert.equal(
      await plain
        .getByRole("link", { name: "https://example.org/ordinary" })
        .getAttribute("href"),
      "https://example.org/ordinary",
    );
    assert.equal(
      await plain.getByRole("link", { name: "허용되지 않는 주소" }).count(),
      0,
    );
    await newsletter(plain).click();
    assert.deepEqual(
      await p.evaluate(() => calls.filter((x) => x[0] === "link").at(-1)),
      ["link", newsletterUrl],
    );
    assert.deepEqual(external, []);
    assert.match(
      await p.locator(".mailPlain").innerText(),
      /^First line\n\nSecond line/,
    );
    await p.getByRole("button", { name: "서식 보기" }).click();
    await rich.getByRole("heading", { name: "Project update" }).waitFor();
    await p.locator(".row").nth(1).click();
    const receiver = p.locator(".recipient");
    await receiver.waitFor();
    assert.match(
      await receiver.innerText(),
      /받는 사람.*second@example.org.*team@example.org/,
    );
    assert.match(await receiver.innerText(), /참조.*copy@example.org/);
    await receiver.click();
    assert.equal(await receiver.getAttribute("aria-expanded"), "true");
    assert.match(
      await p.locator(".body").innerText(),
      /^First line\n\nSecond line\nThird line/,
    );
    assert.equal(
      await receiver.locator("strong").filter({ hasText: "Team, One" }).count(),
      1,
    );
    assert.equal(
      await receiver.locator("strong").filter({ hasText: "Copy Desk" }).count(),
      1,
    );
    await p.getByText("이전 인용문 보기", { exact: true }).click();
    assert.match(
      await p.locator("blockquote").innerText(),
      /From: Sender\nTo: Team\nCc: Copy\nForwarded text/,
    );
    await p.getByText("인용문 접기", { exact: true }).click();
    await p.getByTitle("전체 답장", { exact: true }).click();
    const toGroup = p.getByRole("button", { name: "받는 사람 편집" });
    await toGroup.waitFor();
    assert.equal(
      await toGroup.getByText("Team, One", { exact: true }).count(),
      1,
    );
    assert.equal(
      await toGroup
        .locator('[title="first@example.org"], [title="second@example.org"]')
        .count(),
      0,
    );
    const ccGroup = p.getByRole("button", { name: "참조 편집", exact: true });
    assert.equal(await ccGroup.innerText(), "Copy Desk");
    await p.locator(".writing").fill("Reply all fixture");
    p.on("dialog", (d) => d.accept());
    await p.locator(".sendbar .primary").click();
    await p.waitForFunction(() =>
      calls.some((x) => x[1]?.text?.startsWith("Reply all fixture\n\n")),
    );
    const all = await p.evaluate(() =>
      calls.find((x) => x[1]?.text?.startsWith("Reply all fixture\n\n")),
    );
    assert.equal(all[0], "second@example.org");
    assert.match(all[1].text, /님이 작성:\n> /);
    assert.deepEqual(
      all[1].to.map((x) => x.address),
      ["reply@example.org", "team@example.org"],
    );
    assert.deepEqual(
      all[1].cc.map((x) => x.address),
      ["copy@example.org"],
    );
    assert.deepEqual(all[1].bcc, []);
    await p.locator(".reply").click();
    await p.waitForFunction(
      () => document.querySelector(".writing")?.innerText === "GPT reply",
    );
    await p.locator(".sendbar .primary").click();
    await p.waitForFunction(() =>
      window.calls.some(
        (x) =>
          x[0] === "second@example.org" &&
          x[1]?.text?.startsWith("GPT reply\n\n"),
      ),
    );
    await p.locator(".row").first().click();
    await p.locator(".reply").click();
    await p.locator(".writing").fill("수동 작성");
    await p.waitForTimeout(600);
    assert.equal(await p.locator(".writing").innerText(), "수동 작성");
    await p.getByTitle("임시 저장 후 닫기").click();
    await p.locator(".settings").click();
    await p.locator(".identityRow input").last().check();
    for (const [index, name] of ["First Team", "Second Team"].entries()) {
      await p.locator(".identityRow button").nth(index).click();
      const box = p.locator(".signatureBox .writing");
      await box.fill(name);
      await box.selectText();
      await p.locator('.signatureBox [title="굵게"]').click();
      if (index) {
        await box.selectText();
        await p.getByTitle("서명 링크 삽입").click();
        assert.equal(
          await p.getByLabel("표시할 문구").inputValue(),
          "Second Team",
        );
        await p.getByLabel("링크 주소").fill("javascript:bad()");
        await p.getByRole("button", { name: "링크 적용" }).click();
        await p.getByRole("alert").filter({ hasText: "https://" }).waitFor();
        await p.getByLabel("링크 주소").fill("https://example.org/team");
        await p.getByRole("button", { name: "링크 적용" }).click();
        assert.equal(
          await box.locator("a").getAttribute("href"),
          "https://example.org/team",
        );
      }
      if (index) await p.locator(".signatureOptions input").last().uncheck();
      await p.getByText("서명 저장", { exact: true }).click();
    }
    await p.reload();
    await p.locator(".compose").click();
    assert.equal(
      await p.locator(".from select").inputValue(),
      "second@example.org",
    );
    const sig = p.locator(".outgoingSignature");
    assert.match(await sig.innerText(), /Second Team/);
    assert.equal(
      await sig.locator("a").getAttribute("href"),
      "https://example.org/team",
    );
    await p.locator(".from select").selectOption("first@example.org");
    assert.match(await sig.innerText(), /First Team/);
    await p.getByTitle("이 메일에서 서명 제거").click();
    assert.equal(await sig.count(), 0);
    await p.locator(".signatureAction").click();
    await p
      .getByPlaceholder("받는 사람")
      .fill('김민지, "Smith, Jane" <jane@example.org>');
    await p.getByPlaceholder("받는 사람").press("Tab");
    const toNames = p.getByRole("button", { name: "받는 사람 편집" });
    assert.match(await toNames.innerText(), /김민지/);
    assert.match(await toNames.innerText(), /Smith, Jane/);
    await p.getByRole("button", { name: "참조 · 숨은 참조" }).click();
    await p.getByPlaceholder("참조", { exact: true }).fill("cc@example.org");
    await p.getByPlaceholder("숨은 참조").fill("private@example.org");
    await p.locator(".editor .writing").fill("Hello");
    await p.locator(".sendbar .primary").click();
    const [from, sent] = await p.evaluate(() =>
      calls.find((x) => x[1]?.text?.startsWith("Hello")),
    );
    assert.equal(from, "first@example.org");
    assert.deepEqual(sent.to, [
      { address: "named@example.org", name: "김민지" },
      { address: "jane@example.org", name: "Smith, Jane" },
    ]);
    assert.equal(sent.cc[0].address, "cc@example.org");
    assert.equal(sent.bcc[0].address, "private@example.org");
    assert.equal(sent.text, "Hello\n\nFirst Team");
    assert.match(sent.html, /font-weight: bold;.*First Team/);
    assert.equal(sent.html.match(/Team/g).length, 1);
    await p.locator(".row").nth(1).click();
    const feedback = p.getByRole("link", { name: /I’m satisfied/ });
    await feedback.click();
    assert.equal(await p.getByRole("link", { name: "Unsafe link" }).count(), 0);
    assert(!(await p.locator(".body").innerText()).includes("<a"));
    assert.deepEqual(
      await p.evaluate(() =>
        calls.find((x) => x[0] === "link" && x[1].includes("/feedback")),
      ),
      ["link", "https://example.org/feedback?one=1&two=2"],
    );
    await p.locator(".reply").click();
    await p.locator(".writing").filter({ hasText: "GPT reply" }).waitFor();
    assert.equal(await p.evaluate(() => lastAI.omitSignature), false);
    assert.equal(await sig.count(), 0);
    await p.locator(".signatureAction").click();
    assert.match(await sig.innerText(), /Second Team/);
    await p.locator(".sendbar .primary").click();
    assert(
      await p.evaluate(() =>
        calls.some((x) =>
          x[1]?.html?.includes('href="https://example.org/team"'),
        ),
      ),
    );
    await p.locator(".row").first().click();
    await p.locator(".reply").click();
    assert.equal(await p.locator(".writing").innerText(), "수동 작성");
    assert.equal(await sig.count(), 0);
    await p.locator(".settings").click();
    await p.getByLabel("AI 모델", { exact: true }).selectOption("gpt-6.2-sol");
    await p.getByLabel("답장 작성 모델").selectOption("gpt-6.3-astra");
    await p.getByLabel("받은편지 정리 모델").selectOption("gpt-5.6-luna");
    await p.getByLabel("기본 추론 강도").selectOption("medium");
    await p.getByLabel("답장 작성 추론 강도").selectOption("xhigh");
    await p.getByLabel("받은편지 정리 추론 강도").selectOption("minimal");
    assert.deepEqual(
      await p.evaluate(() => {
        const { aiEffort, replyEffort, labelsEffort } = JSON.parse(
          localStorage.testPrefs,
        );
        return [aiEffort, replyEffort, labelsEffort];
      }),
      ["medium", "xhigh", "minimal"],
    );
    await p.getByLabel("답장 작성 모델").selectOption("");
    assert.equal(await p.getByLabel("답장 작성 추론 강도").inputValue(), "");
    assert.equal(
      await p
        .getByLabel("답장 작성 추론 강도")
        .locator('option[value="xhigh"]')
        .count(),
      0,
    );
    await p.getByLabel("답장 작성 모델").selectOption("gpt-6.3-astra");
    assert.equal(
      await p.evaluate(() => JSON.parse(localStorage.testPrefs).replyModel),
      "gpt-6.3-astra",
    );
    assert.equal(
      await p.evaluate(() => JSON.parse(localStorage.testPrefs).labelsModel),
      "gpt-5.6-luna",
    );
    await p.getByRole("button", { name: "저장 폴더 선택" }).click();
    await p.getByText("/example/Attachments", { exact: true }).waitFor();
    assert.equal(
      await p.evaluate(() => JSON.parse(localStorage.testPrefs).aiModel),
      "gpt-6.2-sol",
    );
    assert.equal(
      await p.evaluate(() => JSON.parse(localStorage.testPrefs).downloadFolder),
      "/example/Attachments",
    );
    await p.evaluate(() => {
      window.failCatalog = true;
    });
    await p.getByRole("button", { name: "모델 목록 새로고침" }).click();
    await p.getByText("모델 목록을 가져오지 못했습니다.").waitFor();
    assert(await p.getByLabel("AI 모델", { exact: true }).isDisabled());
    await p.evaluate(() => {
      window.failCatalog = false;
      window.alternateCatalog = true;
    });
    await p.getByRole("button", { name: "모델 목록 새로고침" }).click();
    await p
      .getByLabel("AI 모델", { exact: true })
      .locator('option[value="account-specific"]')
      .waitFor({ state: "attached" });
    assert(
      await p
        .getByLabel("AI 모델", { exact: true })
        .locator('option[value="gpt-6.2-sol"]')
        .isDisabled(),
    );
    await p.locator('.modal [title="닫기"]').click();
    await p.getByTitle("검색 필터").click();
    await p.getByLabel("시작일").fill("2026-01-08");
    await p.getByLabel("종료일").fill("2026-01-08");
    assert.equal(await p.locator(".row").count(), 1);
    assert.match(await p.locator(".row").innerText(), /second@example.org/);
    await p
      .getByRole("searchbox", { name: "보낸 사람" })
      .fill("first@example.org");
    assert.equal(await p.locator(".row").count(), 0);
    await p.getByRole("button", { name: "초기화" }).click();
    await p.getByRole("searchbox", { name: "보낸 사람" }).fill("FIRST@EXAMPLE");
    assert.equal(await p.locator(".row").count(), 1);
    await p.getByRole("button", { name: "초기화" }).click();
    await p.getByTitle("검색 필터").click();
    await p.getByRole("button", { name: "선택", exact: true }).click();
    await p.getByLabel("목록 전체").check();
    await p.getByTitle("선택한 메일 휴지통으로 이동").click();
    await p.getByText(/1통 이동, 1통 실패/).waitFor();
    assert.equal(await p.locator(".row").count(), 1);
    assert(await p.locator(".mailCheckbox").isChecked());
    await p.evaluate(() => {
      window.retryTrash = true;
    });
    await p.getByTitle("선택한 메일 휴지통으로 이동").click();
    await p.getByText("1통을 휴지통으로 옮겼습니다.").waitFor();
    assert.equal(await p.locator(".row").count(), 0);
    assert.deepEqual(
      await p.evaluate(() =>
        calls
          .filter((x) => x[0] === "trash")
          .map((x) => x[1])
          .sort(),
      ),
      ["first@example.org", "second@example.org", "second@example.org"],
    );
    await p.goto("file://" + process.cwd() + "/dist/Mello.html?unread");
    const unreadTab = p.getByRole("button", { name: "안 읽음", exact: true });
    const rows = p.locator(".row");
    await rows.last().waitFor();
    await unreadTab.click();
    assert.equal(await rows.count(), 2);
    assert.deepEqual(await p.evaluate(() => calls), []);
    await p.evaluate(() => {
      window.pauseSync = true;
    });
    await p.getByTitle("새로고침").click();
    await p.waitForFunction(() => window.resumeSync);
    await rows.first().click();
    await p
      .locator(".letter.focus .mailPlain")
      .getByText("First unread body")
      .waitFor();
    assert.equal(await rows.count(), 1);
    assert.deepEqual(await p.evaluate(() => calls), [
      ["inbox@example.org", "a", [], ["UNREAD"]],
    ]);
    await p.evaluate(() => {
      window.pauseSync = false;
      window.resumeSync();
    });
    await p.locator('[title="새로고침"] .spin').waitFor({ state: "detached" });
    assert.equal(await rows.count(), 1);
    assert(await p.getByTitle("안 읽음으로 표시", { exact: true }).isVisible());
    await p.getByTitle("다음 메일").click();
    await p.getByText("Read update failed").waitFor();
    assert.equal(await rows.count(), 1);
    await p.evaluate(() => {
      window.retryRead = true;
    });
    await rows.first().press("Enter");
    await rows.first().waitFor({ state: "detached" });
    assert(
      await p.locator(".mailPlain").getByText("Second unread body").isVisible(),
    );
    await p.getByRole("button", { name: "전체", exact: true }).click();
    assert.equal(await p.locator(".row.unread").count(), 0);
    await p.getByTitle("안 읽음으로 표시", { exact: true }).click();
    await p
      .locator(".row.unread")
      .getByText("Second unread", { exact: true })
      .waitFor();
    await unreadTab.click();
    assert.equal(await rows.count(), 1);
    await p.goto("file://" + process.cwd() + "/dist/Mello.html?imap");
    await p.locator(".imapForm input[type=email]").fill("person0@example.org");
    await p.locator(".imapForm input[type=password]").fill("wrong");
    await p.locator(".imapForm button[type=submit]").click();
    assert.equal(
      await p.locator(".imapForm input[type=password]").inputValue(),
      "",
    );
    await p
      .locator(".imapForm input[type=password]")
      .fill("abcd efgh ijkl mnop");
    await p.locator(".imapForm button[type=submit]").click();
    await p.locator(".settings").click();
    await p.getByText("IMAP", { exact: true }).waitFor();
    assert.equal(
      await p.locator(".imapForm input[type=password]").inputValue(),
      "",
    );
    await p.goto("file://" + process.cwd() + "/dist/Mello.html?login");
    await p.getByText("Google OAuth", { exact: true }).click();
    await p.getByText("Google 등록 파일 선택 (.json)").click();
    await p.getByText("Google 계정으로 계속하기", { exact: true }).click();
    await p.locator(".settings").click();
    await p.getByText("Google 계정 추가", { exact: true }).click();
    await p.waitForFunction(
      () => document.querySelectorAll(".accounts button").length === 2,
    );
    assert.equal(
      await p.locator(".accounts button").last().getAttribute("title"),
      "person1@example.org",
    );
    console.log(
      "Mock Gmail MIME, two-account routing, labels, replies, manual edit protection passed",
    );
  } finally {
    await browser.close();
  }
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
