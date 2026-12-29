const { recipientFields, addressHeader } = require("./recipients.cjs");
const { ImapFlow } = require("imapflow");
const nodemailer = require("nodemailer");
const qp = require("libqp");
const iconv = require("iconv-lite");
const { messagePart, format } = require("./message-text.cjs");
const { categories, folderQuery, searchQuery } = require("./mail-query.cjs");
const uid = { uid: true };
const limit = 512 * 1024;
function credentials(email, password) {
  const user = String(email || "")
    .trim()
    .toLowerCase();
  const pass = String(password || "").replace(/\s/g, "");
  if (
    !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(user) ||
    !/^[a-zA-Z0-9]{16}$/.test(pass)
  )
    throw Error(
      "Gmail 주소와 Google에서 발급받은 16자리 앱 비밀번호를 확인하세요.",
    );
  return { email: user, method: "imap", password: pass };
}
function options(a, host, port) {
  return {
    host,
    port,
    secure: true,
    tls: { minVersion: "TLSv1.2", rejectUnauthorized: true },
    auth: { user: a.email, pass: a.password },
    logger: false,
    connectionTimeout: 20000,
    greetingTimeout: 20000,
    socketTimeout: 60000,
  };
}
function parts(node, files) {
  if (!node) return [];
  const name = node.dispositionParameters?.filename || node.parameters?.name;
  const id = node.part || "1";
  const image = node.type?.startsWith("image/");
  const cid = image && node.id?.trim().replace(/^<|>$/g, "");
  const message = node.type === "message/rfc822";
  if (name || cid || message || node.disposition === "attachment") {
    files.push({
      id,
      name:
        name ||
        (cid
          ? "image." + node.type.slice(6).split("+")[0]
          : message
            ? "message.eml"
            : "attachment-" + id),
      size: node.size || 0,
      ...(cid ? { cid } : {}),
    });
    return [];
  }
  if (node.type?.startsWith("multipart/")) {
    const children = (node.childNodes || [])
      .map((child) => parts(child, files))
      .filter((list) => list.length);
    if (node.type === "multipart/alternative") children.reverse();
    return children.flat();
  }
  return ["text/plain", "text/html"].includes(node.type)
    ? [{ ...node, part: id }]
    : [];
}
function decode(node, bytes) {
  if (!bytes) return { text: "" };
  let data = bytes;
  if (node.encoding === "base64")
    data = Buffer.from(bytes.toString("ascii"), "base64");
  if (node.encoding === "quoted-printable") data = qp.decode(bytes);
  const charset = node.parameters?.charset || "utf-8";
  const text = iconv.decode(
    data,
    iconv.encodingExists(charset) ? charset : "utf-8",
  );
  const part = messagePart(text, node.type);
  if (node.size > limit) {
    part.text += "\n\n[긴 메일의 일부만 표시됩니다.]";
    // Avoid letting a cut-off HTML tag consume the truncation notice.
    part.html = undefined;
  }
  return part;
}
// Gmail API IDs are hex. X-GM-MSGID and X-GM-THRID use decimal strings.
function decimal(id) {
  if (!/^[0-9a-f]{1,16}$/i.test(id)) throw Error("잘못된 메일 ID");
  return BigInt("0x" + id).toString();
}
// The parts of a message that can change after delivery.
function status(m) {
  const labels = [...(m.labels || [])];
  const has = (k) => labels.some((v) => v.toLowerCase() === k);
  return {
    star: m.flags.has("\\Flagged"),
    unread: !m.flags.has("\\Seen"),
    label: labels.find((s) => s.startsWith("Mello/"))?.slice(6),
    inbox: has("\\inbox"),
    sent: has("\\sent"),
    // All Mail never contains spam. The spam mailbox sets this itself.
    spam: false,
  };
}
function message(email, m, files) {
  const env = m.envelope || {},
    from = env.from?.[0] || {};
  const mid = BigInt(m.emailId).toString(16);
  return {
    format,
    id: email + "/" + mid,
    mid,
    account: email,
    thread: m.threadId && BigInt(m.threadId).toString(16),
    ref: env.messageId,
    from: from.address,
    name: from.name || from.address || "발신자 없음",
    replyTo: env.replyTo?.[0]?.address,
    to: addressHeader(env.to),
    cc: addressHeader(env.cc),
    subject: env.subject || "(제목 없음)",
    body: "",
    files,
    date: new Date(m.internalDate || env.date).getTime(),
    ...status(m),
  };
}
async function read(client, email, query, max, known, stored) {
  let ids = await client.search(query, uid);
  if (!Array.isArray(ids)) throw Error("IMAP search failed");
  if (known) {
    const pending = [];
    while (ids.length && pending.length < max) {
      const meta = await client.fetchAll(
        ids.splice(-200),
        { emailId: true },
        uid,
      );
      for (const m of meta.reverse()) {
        if (!known.has(email + "/" + BigInt(m.emailId).toString(16)))
          pending.push(m.uid);
        if (pending.length === max) break;
      }
    }
    ids = pending.reverse();
  }
  ids = ids.slice(-max);
  if (!ids.length) return [];
  const result = [],
    pending = [];
  const hidden = (row) =>
    row.flags.has("\\Draft") || row.flags.has("\\Deleted");
  if (stored) {
    // Delivered content never changes. Only flags and labels are read again.
    const latest = await client.fetchAll(
      ids,
      { emailId: true, labels: true, flags: true },
      uid,
    );
    ids = [];
    for (const m of latest) {
      const row = stored(BigInt(m.emailId).toString(16));
      if (!row) ids.push(m.uid);
      else if (!hidden(m)) result.push({ ...row, ...status(m) });
    }
    if (!ids.length) return result.sort((a, b) => a.date - b.date);
  }
  const rows = await client.fetchAll(
    ids,
    {
      envelope: true,
      bodyStructure: true,
      threadId: true,
      labels: true,
      flags: true,
      internalDate: true,
    },
    uid,
  );
  for (const row of rows) {
    if (hidden(row)) continue;
    const files = [];
    const candidates = parts(row.bodyStructure, files);
    const item = message(email, row, files);
    result.push(item);
    if (candidates.length) pending.push({ uid: row.uid, item, candidates });
  }
  // Fetch just the preferred MIME section. Try an alternative if it has no text.
  while (pending.length) {
    const groups = Map.groupBy(
      pending.splice(0),
      (target) => target.candidates[0].part,
    );
    for (const [part, group] of groups) {
      for (let start = 0; start < group.length; start += 12) {
        const batch = group.slice(start, start + 12);
        const bodies = await client.fetchAll(
          batch.map((target) => target.uid),
          { bodyParts: [{ key: part, start: 0, maxLength: limit }] },
          uid,
        );
        const byUid = new Map(bodies.map((row) => [row.uid, row]));
        for (const target of batch) {
          const candidate = target.candidates.shift();
          const body = decode(
            candidate,
            byUid.get(target.uid)?.bodyParts?.get(part),
          );
          target.item.bodyHtml ||= body.html;
          if (body.text.trim()) target.item.body = body.text;
          else if (target.candidates.length) pending.push(target);
        }
      }
    }
  }
  return result.sort((a, b) => a.date - b.date);
}
const unavailable =
  "Gmail의 전체보관함을 찾을 수 없습니다. Gmail 라벨 설정에서 전체보관함의 IMAP 표시를 켜세요.";
const spamHidden =
  "Gmail의 스팸함을 찾을 수 없습니다. Gmail 라벨 설정에서 스팸함의 IMAP 표시를 켜세요.";
const authError =
  "Gmail 인증에 실패했습니다. 2단계 인증, 앱 비밀번호, 조직의 IMAP 허용 여부를 확인하세요.";
function factory(
  createClient = (o) => new ImapFlow(o),
  createTransport = (o) => nodemailer.createTransport(o),
) {
  const sessions = new WeakMap();
  function close(a) {
    const entry = sessions.get(a);
    if (entry) {
      clearTimeout(entry.timer);
      entry.closed = true;
      entry.client?.close();
      sessions.delete(a);
    }
  }
  // One serial connection per account avoids exhausting Gmail connections during bulk labeling.
  function run(a, fn) {
    let entry = sessions.get(a);
    if (!entry) {
      entry = { pending: Promise.resolve() };
      sessions.set(a, entry);
    }
    const task = entry.pending.then(async () => {
      if (entry.closed) throw Error("해제된 계정입니다.");
      clearTimeout(entry.timer);
      let client = entry.client;
      try {
        if (!client?.usable) {
          client = createClient({
            ...options(a, "imap.gmail.com", 993),
            disableAutoIdle: true,
          });
          entry.client = client;
          client.on("error", () => client.close());
          await client.connect();
          const boxes = await client.list();
          const all = boxes.find(
            (x) => x.specialUse === "\\All" || x.flags?.has("\\All"),
          );
          if (!all || !client.capabilities.has("X-GM-EXT-1"))
            throw Error(unavailable);
          entry.trashPath = boxes.find(
            (x) => x.specialUse === "\\Trash" || x.flags?.has("\\Trash"),
          )?.path;
          entry.spamPath = boxes.find(
            (x) => x.specialUse === "\\Junk" || x.flags?.has("\\Junk"),
          )?.path;
          entry.allPath = all.path;
        }
        // The previous task may have left the spam mailbox open.
        if (client.mailbox?.path !== entry.allPath)
          await client.mailboxOpen(entry.allPath);
        return await fn(client, entry);
      } catch (e) {
        client?.close();
        entry.client = null;
        if (e.message === unavailable) throw Error(unavailable);
        if (
          e.authenticationFailed ||
          e.serverResponseCode === "AUTHENTICATIONFAILED"
        )
          throw Error(authError);
        if (e.unavailable) throw e;
        throw Error(
          "Gmail IMAP 작업에 실패했습니다. 연결 상태와 앱 비밀번호를 확인하세요.",
        );
      } finally {
        if (!entry.closed)
          entry.timer = setTimeout(() => close(a), 45000).unref();
      }
    });
    entry.pending = task.catch(() => {});
    return task;
  }
  async function smtp(a, mail) {
    const transport = createTransport({
      ...options(a, "smtp.gmail.com", 465),
      disableFileAccess: true,
      disableUrlAccess: true,
    });
    try {
      if (!mail) {
        await transport.verify();
        return;
      }
      const { subject, html, text, ref, attachments = [] } = mail;
      if (!text?.trim()) throw Error("메일 본문을 입력해 주세요.");
      const sent = await transport.sendMail({
        from: a.email,
        ...recipientFields(mail),
        subject,
        text,
        html,
        inReplyTo: ref,
        references: ref,
        attachments,
      });
      if (!sent.accepted?.length) throw Error("rejected");
      return { id: sent.messageId, rejectedCount: sent.rejected?.length || 0 };
    } catch (e) {
      if (e.code === "EAUTH") throw Error(authError);
      throw Error(
        mail
          ? "SMTP 전송 결과를 확인하지 못했습니다. 다시 보내기 전에 보낸편지함을 확인하세요."
          : "Gmail SMTP 연결에 실패했습니다. 계정 정책과 네트워크를 확인하세요.",
      );
    } finally {
      transport.close();
    }
  }
  async function openSpam(c, { spamPath }) {
    if (!spamPath)
      throw Object.assign(Error(spamHidden), { unavailable: true });
    await c.mailboxOpen(spamPath);
  }
  // Leaves the mailbox that holds the message open for the next command.
  async function locate(c, entry, id) {
    const query = { emailId: decimal(id) };
    let ids = await c.search(query, uid);
    if (!ids?.length && entry.spamPath) {
      await openSpam(c, entry);
      ids = await c.search(query, uid);
    }
    if (ids?.length !== 1) throw Error("Message unavailable");
    return ids[0];
  }
  const list = (a, folder, gmraw, known, stored) =>
    run(a, async (c, entry) => {
      const spam = folder === "spam";
      if (spam) await openSpam(c, entry);
      const rows = await read(c, a.email, { gmraw }, 40, known, stored);
      return spam
        ? rows.map((row) => ({ ...row, spam: true, inbox: false }))
        : rows;
    });
  return {
    close,
    async connect(email, password) {
      const a = credentials(email, password);
      try {
        await run(a, async () => {});
        await smtp(a);
        return a;
      } catch (e) {
        close(a);
        throw e;
      }
    },
    check: (a, previous) =>
      run(a, async (c) => {
        const { uidNext, uidValidity } = await c.status("INBOX", {
          uidNext: true,
          uidValidity: true,
        });
        const cursor = { next: uidNext, validity: String(uidValidity) };
        return {
          cursor,
          changed:
            previous?.validity === cursor.validity && uidNext > previous.next,
        };
      }),
    older: (a, known, _, folder, stored) =>
      list(a, folder, folderQuery(folder), known, stored),
    sync: (a, folder, _, __, stored) =>
      list(a, folder, folderQuery(folder), null, stored),
    search: async (a, terms, _, stored) =>
      list(a, terms.spam ? "spam" : "", searchQuery(terms), null, stored),
    thread: (a, id, stored) =>
      run(a, (c) =>
        read(c, a.email, { threadId: decimal(id) }, 100, null, stored),
      ),
    send: smtp,
    trash: (a, id) =>
      run(a, async (c, entry) => {
        const { trashPath } = entry;
        if (!trashPath || !c.capabilities.has("MOVE")) {
          throw Object.assign(
            Error("Gmail 휴지통의 IMAP 표시와 이동 지원 여부를 확인하세요."),
            { unavailable: true },
          );
        }
        const key = await locate(c, entry, id);
        if (!(await c.messageMove(key, trashPath, uid)))
          throw Error("IMAP MOVE failed");
      }),
    modify: (a, id, add = [], remove = [], label) =>
      run(a, async (c, entry) => {
        const key = await locate(c, entry, id);
        // Spam is a separate mailbox over IMAP, so changing it means moving.
        if (add.includes("SPAM") || remove.includes("SPAM")) {
          const target = add.includes("SPAM") ? entry.spamPath : "INBOX";
          if (!target)
            throw Object.assign(Error(spamHidden), { unavailable: true });
          if (!(await c.messageMove(key, target, uid)))
            throw Error("IMAP MOVE failed");
          return;
        }
        async function update(adding, flags, useLabels = false) {
          if (!flags.length) return;
          const ok = await c[adding ? "messageFlagsAdd" : "messageFlagsRemove"](
            key,
            flags,
            { uid: true, useLabels },
          );
          if (!ok) throw Error("IMAP STORE failed");
        }
        if (label) {
          if (!categories.includes(label)) throw Error("Unknown category");
          const current = await c.fetchOne(key, { labels: true }, uid);
          const wanted = "Mello/" + label;
          const previous = [...current.labels].filter(
            (l) => l.startsWith("Mello/") && l !== wanted,
          );
          if (!current.labels.has(wanted)) await update(true, [wanted], true);
          await update(false, previous, true);
        }
        for (const [adding, values] of [
          [true, add],
          [false, remove],
        ]) {
          if (values.includes("STARRED")) await update(adding, ["\\Flagged"]);
          if (values.includes("UNREAD")) await update(!adding, ["\\Seen"]);
          if (values.includes("INBOX")) await update(adding, ["\\Inbox"], true);
        }
      }),
    download: (a, id, file) =>
      run(a, async (c, entry) => {
        const key = await locate(c, entry, id);
        if (!/^\d+(\.\d+)*$/.test(file.id)) throw Error("Invalid MIME section");
        const { content } = await c.download(key, file.id, { uid: true });
        const chunks = [];
        for await (const chunk of content) chunks.push(chunk);
        return Buffer.concat(chunks);
      }),
  };
}
module.exports = { ...factory(), factory };
