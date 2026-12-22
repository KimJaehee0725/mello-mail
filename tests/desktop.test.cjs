const assert = require("node:assert/strict"),
  { chromium } = require("playwright");
(async () => {
  const c = (await import("@sparticuz/chromium")).default;
  const browser = await chromium.launch({
    executablePath: await c.executablePath(),
    args: c.args,
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1390, height: 900 },
    });
    page.setDefaultTimeout(3000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("file://" + process.cwd() + "/dist/Mello.html");
    const click = (s) => page.getByText(s, { exact: true }).first().click();
    await page.waitForSelector(".row");
    await page.waitForFunction(
      () => document.querySelector(".track")?.scrollLeft > 0,
    );
    await page.screenshot({ path: "dist/Mello.png" });
    await page.getByTitle("대화 넓게 보기").click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: "dist/Thread.png" });
    await page.getByTitle("첫 대화").click();
    await page.waitForFunction(
      () => document.querySelector(".track").scrollLeft < 1,
    );
    await click("이전 인용문 보기");
    assert.equal(await page.locator("blockquote").count(), 1);
    await page.locator(".letter").nth(2).locator(".reply").click();
    assert.equal(await page.locator(".letter").count(), 5);
    assert.equal(
      await page
        .locator(".letter")
        .nth(2)
        .getByRole("button", { name: "받는 사람 편집" })
        .locator("span")
        .getAttribute("title"),
      "seoyeon@studio.example",
    );
    await page.getByTitle("임시 저장 후 닫기").click();
    await page.getByTitle("목록으로 돌아가기").click();
    await page.getByTitle("최신 대화").click();
    await page.waitForFunction(
      () => document.querySelector(".track").scrollLeft > 1000,
    );
    assert.equal(await page.locator(".row").count(), 10);
    await click("첨부파일");
    assert.equal(await page.locator(".row").count(), 1);
    await click("전체");
    await page.locator(".reply").last().click();
    await page.waitForFunction(() =>
      document.querySelector(".writing")?.innerText.includes("서연"),
    );
    await page.locator(".writing").selectText();
    await page.getByTitle("굵게").click();
    assert.match(await page.locator(".writing").innerHTML(), /bold|<b>/);
    await page.getByTitle("임시 저장 후 닫기").click();
    await page.locator("nav button").nth(3).click();
    await page.locator(".row").last().click();
    await click("보내기");
    await click("보낸편지함");
    assert.equal(await page.locator(".row").count(), 2);
    await click("주소록");
    await page
      .locator(".ask input")
      .fill("김민지 min@example.com 연구팀으로 저장해 줘");
    await click("정리");
    await click("연락처 저장");
    await page.getByText("min@example.com").waitFor();
    assert.deepEqual(errors, []);
    console.log("demo passed");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
