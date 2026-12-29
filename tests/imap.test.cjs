const assert = require("node:assert/strict");
const net = require("node:net");
const { once } = require("node:events");
const { createInterface } = require("node:readline");
const { ImapFlow } = require("imapflow");
const nodemailer = require("nodemailer");
const { factory } = require("../src/main/imap.cjs");
// Loopback fixtures use fictional credentials. Production always uses Gmail over TLS.
const seen = [],
  mail = [],
  envelope = [];
const body = Buffer.from(
  "<div>안녕하세요</div><p>첫 문단<br><br>둘째 문단</p>",
).toString("base64");
let htmlAlternative = body;
let box = "",
  onlySpam = false;
const imap = net.createServer((socket) => {
  const line = (s) => socket.write(s + "\r\n");
  line("* OK test IMAP ready");
  let literal = "";
  createInterface({ input: socket }).on("line", (s) => {
    // Non-ASCII searches arrive as a literal after a continuation response.
    if (/\{\d+\}$/.test(s)) {
      literal = s.replace(/\{\d+\}$/, "");
      return line("+ go ahead");
    }
    s = literal + s;
    literal = "";
    const tag = s.split(" ")[0];
    const cmd = s.slice(tag.length + 1);
    if (!/^LOGIN/.test(cmd)) seen.push(cmd);
    if (/^CAPABILITY/.test(cmd))
      line("* CAPABILITY IMAP4rev1 X-GM-EXT-1 SPECIAL-USE MOVE");
    if (cmd === 'LIST "" ""') line('* LIST (\\Noselect) "/" ""');
    if (/^LIST/.test(cmd) && cmd.includes("*")) {
      line('* LIST (\\All) "/" "[Gmail]/All Mail"');
      line('* LIST (\\Trash) "/" "[Gmail]/Trash"');
      line('* LIST (\\Junk) "/" "[Gmail]/Spam"');
    }
    if (/^SELECT/.test(cmd)) {
      box = cmd;
      line("* 1 EXISTS");
      line("* OK [UIDVALIDITY 1] valid");
      line("* FLAGS (\\Seen \\Flagged)");
    }
    if (/^STATUS/.test(cmd)) line("* STATUS INBOX (UIDVALIDITY 1 UIDNEXT 11)");
    if (/^UID SEARCH/.test(cmd))
      line(onlySpam && !/Spam/.test(box) ? "* SEARCH" : "* SEARCH 10");
    if (/^UID FETCH/.test(cmd)) {
      const part = cmd.match(/BODY\.PEEK\[(1\.[12])\]/)?.[1];
      if (part) {
        const encoded =
          part === "1.2"
            ? htmlAlternative
            : Buffer.from("Plain fallback").toString("base64");
        line(
          `* 1 FETCH (UID 10 BODY[${part}]<0> {${encoded.length}}\r\n${encoded})`,
        );
      } else {
        line(
          '* 1 FETCH (UID 10 X-GM-MSGID 18446744073709551614 X-GM-THRID 9007199254740993 X-GM-LABELS (\\Inbox "Other") FLAGS (\\Flagged) INTERNALDATE "07-Jan-2026 12:00:00 +0000" ENVELOPE (NIL "Hi" (("Alice" NIL "alice" "example.org")) NIL NIL (("First" NIL "first" "example.org") (NIL NIL "second" "example.org")) (("Copy Desk" NIL "copy" "example.org")) (("Hidden" NIL "hidden" "example.org")) NIL "<origin@example.org>") BODYSTRUCTURE ((("TEXT" "PLAIN" ("CHARSET" "UTF-8") NIL NIL "BASE64" 20 1)("TEXT" "HTML" ("CHARSET" "UTF-8") NIL NIL "BASE64" 20 1) "ALTERNATIVE")("APPLICATION" "PDF" ("NAME" "file.pdf") NIL NIL "BASE64" 200 NIL ("ATTACHMENT" ("FILENAME" "file.pdf")))("MESSAGE" "RFC822" NIL NIL NIL "7BIT" 50 (NIL "Inner" NIL NIL NIL NIL NIL NIL NIL NIL) ("TEXT" "PLAIN" NIL NIL NIL "7BIT" 10 1) 3) "MIXED"))',
        );
      }
    }
    line(tag + " OK done");
  });
});
const smtp = net.createServer((socket) => {
  const line = (s) => socket.write(s + "\r\n");
  line("220 mail.example.org ESMTP");
  let data = false;
  createInterface({ input: socket }).on("line", (s) => {
    if (data && s !== ".") {
      mail.push(s);
      return;
    }
    if (s === ".") data = false;
    if (s.startsWith("EHLO"))
      return line("250-mail.example.org\r\n250 AUTH PLAIN");
    if (s.startsWith("AUTH PLAIN")) return line("235 Authenticated");
    if (s.startsWith("RCPT TO:")) envelope.push(s);
    if (s === "DATA") {
      data = true;
      return line("354 Continue");
    }
    if (s === "QUIT") {
      line("221 Bye");
      socket.end();
      return;
    }
    line("250 OK");
  });
});
function loopback(o, server, host, port) {
  assert.equal(o.host, host);
  assert.equal(o.port, port);
  assert.equal(o.secure, true);
  assert.equal(o.tls.rejectUnauthorized, true);
  assert.equal(o.auth.pass, "abcdefghijklmnop");
  return {
    ...o,
    host: "127.0.0.1",
    port: server.address().port,
    secure: false,
    ignoreTLS: true,
    doSTARTTLS: false,
    socketTimeout: 4000,
  };
}
async function main() {
  for (const server of [imap, smtp]) {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
  }
  const service = factory(
    (o) => new ImapFlow(loopback(o, imap, "imap.gmail.com", 993)),
    (o) => nodemailer.createTransport(loopback(o, smtp, "smtp.gmail.com", 465)),
  );
  await assert.rejects(service.connect("user@example.org", "bad"), /16/);
  const a = await service.connect("User@example.org", "abcd efgh ijkl mnop");
  try {
    assert.equal(mail.length, 0);
    const initial = await service.check(a);
    assert.equal(initial.changed, false);
    assert.equal(initial.cursor.next, 11);
    assert.equal(
      (await service.check(a, { validity: "1", next: 10 })).changed,
      true,
    );
    assert.equal(
      (await service.check(a, { validity: "2", next: 10 })).changed,
      false,
    );
    assert(!seen.some((cmd) => cmd.includes("FETCH")));
    assert.deepEqual(
      await service.older(a, new Set([a.email + "/fffffffffffffffe"])),
      [],
    );
    const [m] = await service.sync(a, "inbox");
    assert.equal(m.mid, "fffffffffffffffe");
    assert.equal(m.thread, "20000000000001");
    assert.equal(m.name, "Alice");
    assert.equal(m.from, "alice@example.org");
    assert.deepEqual(
      m.files.map((x) => [x.id, x.name]),
      [
        ["2", "file.pdf"],
        ["3", "message.eml"],
      ],
    );
    assert.equal(m.body, "안녕하세요\n\n첫 문단\n\n둘째 문단");
    assert.match(m.bodyHtml, /<p>첫 문단<br><br>둘째 문단<\/p>/);
    assert.equal(m.to, "First <first@example.org>, second@example.org");
    assert.equal(m.cc, "Copy Desk <copy@example.org>");
    assert.equal(m.bcc, undefined);
    assert(seen.some((x) => x.includes("BODY.PEEK[1.2]")));
    assert(!seen.some((x) => x.includes("BODY.PEEK[1.1]")));
    // A stored message is not downloaded again, but its flags are.
    seen.length = 0;
    const [again] = await service.sync(a, "sent", null, null, (mid) =>
      mid === m.mid ? { ...m, body: "kept", star: false } : undefined,
    );
    assert.deepEqual([again.body, again.star], ["kept", true]);
    assert(!seen.some((x) => /BODY\.PEEK|BODYSTRUCTURE/.test(x)));
    await service.sync(a, "inbox");
    htmlAlternative = Buffer.from(
      '<img src="https://example.org/image.png">',
    ).toString("base64");
    const [picture] = await service.sync(a, "inbox");
    assert.equal(picture.body, "Plain fallback");
    assert.match(picture.bodyHtml, /image\.png/);
    await service.search(a, { text: "봄 캠페인", sender: 'a"b', from: 5000 });
    const query = seen.findLast((x) => x.includes("X-GM-RAW"));
    assert.match(query, /CHARSET UTF-8/);
    assert.match(query, /\(봄 캠페인\) from:\("a b"\) after:4 -in:drafts/);
    await assert.rejects(service.search(a, {}));
    htmlAlternative = body;
    assert(m.unread && m.inbox && m.star);
    assert.equal((await service.thread(a, m.thread))[0].id, m.id);
    await service.modify(a, m.mid, [], ["UNREAD", "INBOX"], "업무");
    assert(seen.some((x) => x.includes("X-GM-THRID 9007199254740993")));
    assert(seen.some((x) => x.includes("X-GM-MSGID 18446744073709551614")));
    assert(seen.some((x) => x.includes("+FLAGS") && x.includes("\\Seen")));
    assert(
      seen.some((x) => x.includes("-X-GM-LABELS") && x.includes("\\Inbox")),
    );
    assert(
      seen.some((x) => x.includes("+X-GM-LABELS") && x.includes("Mello/")),
    );
    await service.send(a, {
      to: [
        { name: "Alice", address: m.from },
        { name: "Second", address: "second@example.org" },
      ],
      cc: "cc@example.org",
      bcc: "hidden@example.org",
      subject: "Re: Hi",
      text: "Thanks",
      html: "<b>Thanks</b>",
      ref: m.ref,
      attachments: [{ filename: "report.txt", content: Buffer.from("data!") }],
    });
    assert(mail.some((line) => /filename=report\.txt/.test(line)));
    assert(mail.includes(Buffer.from("data!").toString("base64")));
    assert(
      mail.includes(
        "To: Alice <alice@example.org>, Second <second@example.org>",
      ),
    );
    assert(mail.includes("Cc: cc@example.org"));
    assert(
      envelope.some((line) => /^RCPT TO:\s*<hidden@example\.org>$/.test(line)),
    );
    assert(
      !mail.some(
        (line) =>
          line.startsWith("Bcc:") || line.includes("hidden@example.org"),
      ),
    );
    assert(mail.includes("In-Reply-To: <origin@example.org>"));
    assert(mail.includes("From: user@example.org"));
    await service.trash(a, m.mid);
    assert(seen.includes('UID MOVE 10 "[Gmail]/Trash"'));
    // Spam is a separate mailbox. Later work returns to All Mail.
    onlySpam = true;
    const [junk] = await service.sync(a, "spam");
    assert.deepEqual([junk.mid, junk.spam, junk.inbox], [m.mid, true, false]);
    assert.match(box, /Spam/);
    assert.deepEqual(await service.sync(a, "inbox"), []);
    assert.match(box, /All Mail/);
    await service.modify(a, m.mid, ["INBOX"], ["SPAM"]);
    assert(seen.includes("UID MOVE 10 INBOX"));
    await service.modify(a, m.mid, ["SPAM"], ["INBOX"]);
    assert(seen.includes('UID MOVE 10 "[Gmail]/Spam"'));
    onlySpam = false;
    assert(!seen.some((x) => /EXPUNGE|\\Deleted/.test(x)));
    console.log(
      "IMAP and SMTP loopback passed: Gmail IDs, MIME, flags, labels and reply",
    );
  } finally {
    service.close(a);
  }
}
main()
  .catch((e) => {
    console.error(e);
    console.error(seen);
    process.exitCode = 1;
  })
  .finally(() => {
    imap.close();
    smtp.close();
  });
