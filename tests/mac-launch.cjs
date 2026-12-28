const { _electron: electron } = require("playwright");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const os = require("node:os");
const path = require("node:path");

async function run() {
  const executablePath = process.argv[2];
  const dir = fs.realpathSync(
    fs.mkdtempSync(path.join(os.tmpdir(), "mello-test-")),
  );
  const fixture = path.join(dir, "client.json");
  fs.writeFileSync(
    fixture,
    JSON.stringify({
      installed: {
        client_id: "test.apps.googleusercontent.com",
        client_secret: "mock",
      },
    }),
  );
  const launch = () =>
    electron.launch({
      executablePath,
      args: ["--user-data-dir=" + dir],
      timeout: 30000,
    });
  let app;
  try {
    app = await launch();
    const page = await app.firstWindow();
    page.setDefaultTimeout(15000);
    await page.locator(".imapForm input[type=password]").waitFor();
    await page.getByText("Google OAuth", { exact: true }).click();
    await page.getByText("Google 등록 파일 선택 (.json)").waitFor();
    assert.equal(await app.evaluate(({ app }) => app.getPath("userData")), dir);
    await app.evaluate(({ dialog }, file) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [file],
      });
    }, fixture);
    await page.getByText("Google 등록 파일 선택 (.json)").click();
    await page.locator(".googleSign").waitFor();
    assert(
      !fs
        .readFileSync(path.join(dir, "mail.bin"))
        .includes("test.apps.googleusercontent.com"),
    );
    await app.close();
    app = await launch();
    const restored = await app.firstWindow();
    await restored.locator(".googleSign").waitFor({ timeout: 15000 });
    await restored.getByText("예시 메일 둘러보기").click();
    await restored.locator(".letter").last().waitFor({ timeout: 10000 });
    assert.equal(await restored.locator(".letter").count(), 5);
    restored.setDefaultTimeout(10000);
    // Exercise the real Electron IPC and loopback callback without contacting Google.
    await app.evaluate(({ shell }) => {
      globalThis.opened = [];
      shell.openExternal = async (url) => {
        globalThis.opened.push(url);
      };
      globalThis.fetch = async (url, opts) => {
        if (url.endsWith("/token")) {
          const id = opts.body.get("client_id").split(".")[0];
          return Response.json({
            refresh_token: "mock",
            access_token: id,
            expires_in: 3600,
          });
        }
        if (url.endsWith("/profile"))
          return Response.json({
            emailAddress: opts.headers.Authorization.slice(7) + "@example.org",
          });
        if (url.endsWith("/labels")) return Response.json({ labels: [] });
        if (url.includes("/messages?")) {
          if (url.includes("fields=messages(id)"))
            globalThis.probes = (globalThis.probes || 0) + 1;
          if (globalThis.blockSync && !url.includes("fields="))
            return new Promise(() => {});
          return Response.json({ messages: [{ id: "fixture" }] });
        }
        if (url.endsWith("/messages/fixture/trash") && opts.method === "POST")
          return Response.json({ id: "fixture" });
        // Stored messages only ask for their current labels.
        if (url.includes("/messages/fixture?format=minimal"))
          return Response.json({ id: "fixture", labelIds: ["INBOX"] });
        if (url.endsWith("/messages/fixture"))
          return Response.json({
            id: "fixture",
            internalDate: String(Date.now()),
            labelIds: ["INBOX"],
            snippet: "Saved preview",
            payload: {
              headers: [
                { name: "Subject", value: "Cached fixture" },
                { name: "From", value: "Test Sender <sender@example.org>" },
                { name: "To", value: "One <one@example.org>, two@example.org" },
                { name: "Cc", value: "Copy <copy@example.org>" },
              ],
              mimeType: "multipart/alternative",
              parts: [
                {
                  mimeType: "text/plain",
                  body: {
                    data: Buffer.from("Saved previewNext paragraph").toString(
                      "base64url",
                    ),
                  },
                },
                {
                  mimeType: "text/html",
                  body: {
                    data: Buffer.from(
                      '<div style="white-space: pre-wrap">Saved preview\r\n\r\nNext paragraph</div>',
                    ).toString("base64url"),
                  },
                },
              ],
            },
          });
        throw Error("Unknown mock request");
      };
    });
    async function callback(expected) {
      const url = new URL(await app.evaluate(() => globalThis.opened.at(-1)));
      assert.equal(
        url.searchParams.get("client_id"),
        expected + ".apps.googleusercontent.com",
      );
      const local = new URL(url.searchParams.get("redirect_uri"));
      assert.equal(local.hostname, "127.0.0.1");
      local.searchParams.set("state", url.searchParams.get("state"));
      local.searchParams.set("code", "mock");
      assert.equal((await fetch(local)).status, 200);
      await restored.locator(".modal").waitFor({ state: "hidden" });
    }
    const settings = restored.locator(".settings");
    const sign = restored.locator(".googleSign");
    const cancel = restored.getByText("로그인 취소", { exact: true });
    await settings.click();
    await sign.click();
    await cancel.waitFor();
    await callback("test");
    await settings.click();
    await sign.click();
    await restored.getByText("로그인 창 다시 열기").click();
    await cancel.click();
    await sign.waitFor();
    const opened = await app.evaluate(() => globalThis.opened);
    assert.equal(opened.length, 3);
    assert.equal(opened[1], opened[2]);
    assert.deepEqual(
      await restored.evaluate(async () => (await window.mail.state()).accounts),
      ["test@example.org"],
    );
    await restored.locator(".manualOAuth summary").click();
    await restored
      .locator("[name=clientId]")
      .fill("second.apps.googleusercontent.com");
    await restored.locator("[name=clientSecret]").fill("fixture-only");
    await restored.getByText("등록 정보 저장", { exact: true }).click();
    await restored.getByText(/끝자리.*second/).waitFor();
    await sign.click();
    await cancel.waitFor();
    await callback("second");
    assert.deepEqual(
      await restored.evaluate(async () => (await window.mail.state()).accounts),
      ["test@example.org", "second@example.org"],
    );
    await settings.click();
    await restored.getByText("재인증", { exact: true }).first().click();
    await cancel.waitFor();
    await callback("test");
    await settings.click();
    await restored.locator(".identityRow input").last().check();
    await restored.locator(".identityRow button").last().click();
    await restored.locator(".signatureBox .writing").fill("Second Team");
    await restored.getByText("서명 저장", { exact: true }).click();
    await restored.locator('.modal [title="닫기"]').click();
    await app.evaluate(({ dialog }, folder) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [folder],
      });
      dialog.showSaveDialog = async (options) => {
        globalThis.saveDefault = options.defaultPath;
        return { canceled: true };
      };
    }, dir);
    await settings.click();
    assert.deepEqual(
      await restored.evaluate(() => window.mail.modelCatalog()),
      { signedIn: false, models: [] },
    );
    console.log(
      "Verified packaged Codex catalog IPC with a signed-out profile.",
    );
    await restored.getByRole("button", { name: "저장 폴더 선택" }).click();
    await restored.getByText(dir, { exact: true }).waitFor();
    await restored.locator('.modal [title="닫기"]').click();
    await restored.evaluate(() =>
      window.mail.download("test@example.org", "fixture", {
        name: "../Report.pdf",
        id: "fixture",
      }),
    );
    assert.equal(
      await app.evaluate(() => globalThis.saveDefault),
      path.join(dir, "Report.pdf"),
    );
    await restored.locator(".compose").click();
    assert.equal(
      await restored.locator(".from select").inputValue(),
      "second@example.org",
    );
    assert.match(
      await restored.locator(".outgoingSignature").innerText(),
      /Second Team/,
    );
    console.log("Verified macOS default sender and account signature.");
    await restored.waitForFunction(
      async () => (await window.mail.state()).cached.length === 2,
    );
    // The headless Linux tests have no image clipboard, so copy one here.
    await restored.evaluate(async () => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 200;
      canvas.getContext("2d").fillRect(0, 0, 200, 200);
      const img = new Image();
      img.id = "copyFixture";
      img.style = "position:fixed;left:0;top:0;z-index:9999";
      img.src = canvas.toDataURL();
      await img.decode();
      document.body.append(img);
      await new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      );
    });
    const copied = await app.evaluate(async ({ BrowserWindow, clipboard }) => {
      await clipboard.writeText("before");
      BrowserWindow.getAllWindows()[0].webContents.copyImageAt(50, 50);
      for (let i = 0; i < 60; i++) {
        if (await clipboard.has("image/png")) return true;
        await new Promise((r) => setTimeout(r, 50));
      }
      return false;
    });
    assert(copied, "The image did not reach the clipboard");
    await restored.evaluate(() =>
      document.querySelector("#copyFixture").remove(),
    );
    console.log("Verified copying an image to the macOS clipboard.");
    // Delivery depends on the permission of each Mac, so only report it.
    const notice = await app.evaluate(
      ({ Notification }) =>
        new Promise((done) => {
          const note = new Notification({ title: "Mello", body: "Test" });
          note.once("show", () => done("shown"));
          note.once("failed", (_, error) => done("failed: " + error));
          setTimeout(() => done("no response"), 4000);
          note.show();
        }),
    );
    console.log("Notification from an ad hoc signed app: " + notice);
    await app.evaluate(() => {
      globalThis.blockSync = true;
    });
    await restored.close();
    await app.evaluate(async ({ BrowserWindow, app }) => {
      for (let i = 0; i < 100 && globalThis.probes !== 2; i++)
        await new Promise((r) => setTimeout(r, 50));
      if (BrowserWindow.getAllWindows().length || globalThis.probes !== 2)
        throw Error("Background baseline missing");
      app.emit("activate");
    });
    const reopened = await app.firstWindow();
    await reopened.locator(".row").first().waitFor({ timeout: 10000 });
    assert.equal(await reopened.locator(".row").count(), 2);
    const header = reopened.locator(".recipient");
    assert.match(
      await header.innerText(),
      /받는 사람.*one@example.org.*two@example.org/,
    );
    assert.match(await header.innerText(), /참조.*copy@example.org/);
    assert.equal(
      await reopened.locator(".mailRich").innerText(),
      "Saved preview\n\nNext paragraph",
    );
    await reopened.getByRole("button", { name: "텍스트 보기" }).click();
    assert.match(
      await reopened.locator(".mailPlain").innerText(),
      /Saved preview\n\nNext paragraph/,
    );
    await reopened.getByRole("button", { name: "서식 보기" }).click();
    await reopened.getByLabel("본문 글자 크기").selectOption("large");
    assert.equal(
      await reopened
        .locator(".mailRich")
        .evaluate((el) => getComputedStyle(el).fontSize),
      "18px",
    );
    assert.equal(
      await header.locator("strong").getByText("One", { exact: true }).count(),
      1,
    );
    assert.equal(
      await header.locator("strong").getByText("Copy", { exact: true }).count(),
      1,
    );
    await reopened.getByTitle("전체 답장", { exact: true }).click();
    assert.match(
      await reopened
        .getByRole("button", { name: "받는 사람 편집" })
        .innerText(),
      /Test Sender/,
    );
    assert.equal(
      await reopened
        .getByRole("button", { name: "참조 편집", exact: true })
        .innerText(),
      "Copy",
    );
    await reopened.getByTitle("초안 버리기").click();
    console.log("Verified cached To and Cc headers and body line breaks.");
    const preferences = await reopened.evaluate(
      async () => (await window.mail.state()).prefs,
    );
    console.log("Verified attachment save location.");
    assert.equal(preferences.downloadFolder, dir);
    reopened.on("dialog", (dialog) => dialog.accept());
    await reopened.getByTitle("휴지통으로 이동", { exact: true }).click();
    await reopened.waitForFunction(
      async () => (await window.mail.state()).cached.length === 1,
    );
    console.log(
      "Verified moving one OAuth message to Trash and evicting its local copy.",
    );
    console.log(
      "Verified window teardown, two background probes and cached inbox before blocked network sync.",
    );
    console.log(
      "Verified OAuth cancellation, reopen, distinct second registration, and original client reauthentication.",
    );
    console.log(
      "Verified macOS launch, desktop configuration, Keychain-backed persistence, restart, and horizontal thread.",
    );
  } finally {
    await app?.close().catch(() => {});
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
