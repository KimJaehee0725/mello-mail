const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const gmail = require("../src/main/gmail.cjs");
const { imageData } = require("../src/main/images.cjs");
const { searchQuery, folderQuery } = require("../src/main/mail-query.cjs");
const { preferredPart, messagePart } = require("../src/main/message-text.cjs");

(async () => {
  assert.equal(
    searchQuery({
      text: "invoice\nOR x",
      sender: 'Kim") OR (',
      from: 2000,
      through: 9000,
    }),
    '(invoice OR x) from:("Kim   OR") after:1 before:9 -in:drafts',
  );
  assert.equal(folderQuery("unknown"), "in:inbox");
  assert.equal(folderQuery("spam"), "in:spam");
  assert.equal(searchQuery({ text: "a", spam: true }), "(a) in:spam");
  assert.equal(folderQuery("업무"), 'label:"Mello/업무" -in:drafts');
  const png = Buffer.from("89504e470d0a1a0a00", "hex");
  assert.match(imageData(png), /^data:image\/png;base64,/);
  assert.equal(imageData(Buffer.from("<svg onload=x>")), null);
  const picture = messagePart(
    '<p><img alt="x" src="cid:a@b"></p>',
    "text/html",
  );
  assert.match(picture.html, /cid:a@b/);
  assert.deepEqual(preferredPart([{ text: "Plain" }, picture]), {
    text: "Plain",
    html: picture.html,
  });

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mello-out-"));
  try {
    const file = path.join(dir, "계약서.txt");
    fs.writeFileSync(file, "contents");
    const registry = {};
    let saves = 0;
    const outgoing = require("../src/main/outgoing.cjs")(
      registry,
      () => saves++,
      async (source) => Buffer.from("original " + source.mid),
    );
    const [added] = await outgoing.add([file, "relative.txt"]);
    assert.deepEqual(
      [added.name, added.size, added.path],
      ["계약서.txt", 8, undefined],
    );
    assert.equal(registry[added.id], file);
    await assert.rejects(outgoing.add([dir]), /파일만/);
    const files = await outgoing.resolve([
      added,
      { name: "logo.png", cid: "a@b", source: { mid: "m" } },
    ]);
    assert.equal(files[0].content.toString(), "contents");
    assert.equal(files[1].content.toString(), "original m");
    assert.equal(files[1].contentDisposition, "inline");
    // A page cannot name a path, only an ID the main process issued.
    await assert.rejects(
      outgoing.resolve([{ id: file, name: "x" }]),
      /읽을 수/,
    );
    await assert.rejects(
      outgoing.resolve([{ id: "constructor", name: "x" }]),
      /읽을 수/,
    );
    const big = path.join(dir, "big");
    fs.writeFileSync(big, "");
    fs.truncateSync(big, 15 * 1024 * 1024);
    const [one] = await outgoing.add([big]);
    const [two] = await outgoing.add([big]);
    await assert.rejects(outgoing.resolve([one, two]), /25MB/);
    outgoing.prune([{ attachments: [added] }, {}]);
    assert.deepEqual(Object.keys(registry), [added.id]);
    fs.rmSync(file);
    await assert.rejects(outgoing.resolve([added]), /계약서.txt/);

    const calls = [];
    global.fetch = async (url, options) => {
      calls.push({ url, options });
      return { ok: true, json: async () => ({ messages: [] }) };
    };
    const a = {
      access: "fake",
      expiry: Date.now() + 90000,
      email: "a@example.org",
    };
    await gmail.send(a, {
      to: "b@example.org",
      subject: "파일",
      text: "Hi",
      html: '<img src="cid:a@b">',
      thread: "t1",
      attachments: files,
    });
    const { url, options } = calls[0];
    assert.match(
      url,
      /\/upload\/gmail\/v1\/users\/me\/messages\/send\?uploadType=multipart$/,
    );
    const raw = options.body.toString();
    const boundary = options.headers["Content-Type"].split("boundary=")[1];
    assert.equal(raw.split("--" + boundary).length, 4);
    assert.match(raw, /\{"threadId":"t1"\}/);
    assert.match(raw, /Content-Id: <a@b>/i);
    assert.match(raw, /multipart\/related/);
    assert(raw.includes(Buffer.from("contents").toString("base64")));
    await gmail.search(a, { text: "봄" });
    assert.equal(
      new URL(calls[1].url).searchParams.get("q"),
      "(봄) -in:drafts",
    );

    const m = gmail.unpack(
      {
        id: "x",
        payload: {
          mimeType: "multipart/related",
          parts: [
            {
              mimeType: "text/html",
              body: {
                data: Buffer.from('<img src="cid:logo@x">').toString(
                  "base64url",
                ),
              },
            },
            {
              mimeType: "image/png",
              filename: "",
              headers: [{ name: "Content-ID", value: "<logo@x>" }],
              body: { attachmentId: "att", size: 9 },
            },
          ],
        },
      },
      a.email,
      [],
    );
    assert.deepEqual(m.files, [
      { name: "image.png", size: 9, id: "att", cid: "logo@x" },
    ]);
    assert.match(m.bodyHtml, /cid:logo@x/);

    // Gmail omits attachment IDs for small files and attached messages.
    const b64 = (text) => Buffer.from(text).toString("base64url");
    const inner = "Subject: Inner\r\n\r\nInner body 안녕\r\n";
    const payload = {
      partId: "",
      mimeType: "multipart/mixed",
      parts: [
        {
          partId: "0",
          mimeType: "multipart/alternative",
          parts: [
            {
              partId: "0.0",
              mimeType: "text/plain",
              body: { data: b64("Hi") },
            },
          ],
        },
        {
          partId: "1",
          mimeType: "text/csv",
          filename: "small.csv",
          body: { size: 3, data: b64("a,b") },
        },
        {
          partId: "2",
          mimeType: "message/rfc822",
          filename: "",
          body: { size: 0 },
          parts: [
            {
              partId: "2.0",
              mimeType: "text/plain",
              body: { data: b64("Inner body") },
            },
          ],
        },
        {
          partId: "3",
          mimeType: "application/pdf",
          filename: "",
          headers: [{ name: "Content-Disposition", value: "attachment" }],
          body: { attachmentId: "pdf", size: 4 },
        },
      ],
    };
    const full = gmail.unpack({ id: "y", payload }, a.email, []);
    assert.deepEqual(full.files, [
      { name: "small.csv", size: 3, part: "1" },
      { name: "message.eml", size: 0, part: "2" },
      { name: "attachment-3", size: 4, id: "pdf" },
    ]);
    assert.equal(full.body, "Hi");
    const source = [
      'Content-Type: multipart/mixed;\r\n boundary="out er"',
      "",
      "preamble",
      "--out er",
      "Content-Type: multipart/alternative; boundary=in",
      "",
      "--in",
      "",
      "Hi",
      "--in--",
      "--out er",
      "Content-Type: text/csv",
      "",
      "a,b",
      "--out er",
      "Content-Type: message/rfc822",
      "",
      inner + "\r\n--out er",
      "Content-Type: application/pdf",
      "",
      "%PDF",
      "--out er--",
      "",
    ].join("\r\n");
    global.fetch = async (url) => ({
      ok: true,
      json: async () =>
        url.endsWith("format=raw")
          ? { raw: b64(source) }
          : url.endsWith("/attachments/pdf")
            ? { data: b64("%PDF") }
            : { payload },
    });
    const contents = await Promise.all(
      full.files.map(async (file) =>
        (await gmail.download(a, "y", file)).toString(),
      ),
    );
    assert.deepEqual(contents, ["a,b", inner, "%PDF"]);
    await assert.rejects(gmail.download(a, "y", { part: "9" }));
    await assert.rejects(gmail.download(a, "y", { part: "../x" }));
    // An original that comes back empty stops the message.
    const empty = require("../src/main/outgoing.cjs")(
      {},
      () => {},
      async () => Buffer.alloc(0),
    );
    await assert.rejects(
      empty.resolve([{ name: "x.pdf", source: { file: { size: 5 } } }]),
      /x\.pdf · 원본/,
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  console.log(
    "Attachments, embedded images, Gmail queries and media upload passed",
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
