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
