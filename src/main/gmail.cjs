const {
  messagePart,
  joinMessageParts,
  preferredPart,
  format,
} = require("./message-text.cjs");
const { folderQuery, searchQuery } = require("./mail-query.cjs");
const {
  recipientFields,
  headerAddresses,
  addressHeader,
} = require("./recipients.cjs");
const mime = require("libmime");
const section = require("./mime-section.cjs");
const http = require("node:http"),
  crypto = require("node:crypto"),
  Composer = require("nodemailer/lib/mail-composer"),
  parse = require("nodemailer/lib/addressparser");
const random = () => crypto.randomBytes(40).toString("base64url");
async function json(url, { timeout = 45000, ...options }) {
  const res = await fetch(url, {
    ...options,
    signal: AbortSignal.any([
      AbortSignal.timeout(timeout),
      ...(options.signal ? [options.signal] : []),
    ]),
  });
  const j = await res.json();
  if (!res.ok && j.error === "invalid_grant")
    throw Error(
      "Google 인증이 만료되었습니다. 설정에서 같은 계정으로 다시 로그인하세요.",
    );
  if (!res.ok && j.error === "invalid_client")
    throw Error(
      "등록한 OAuth 클라이언트를 확인하고 데스크톱 앱 JSON을 다시 선택하세요.",
    );
  if (!res.ok && j.error?.details?.some((d) => d.reason === "SERVICE_DISABLED"))
    throw Error(
      "Google Cloud 프로젝트에서 Gmail API를 사용 설정한 뒤 다시 시도하세요.",
    );
  if (!res.ok)
    throw Error(j.error_description || j.error?.message || "Gmail 연결 실패");
  return j;
}
const token = (data, signal) =>
  json("https://oauth2.googleapis.com/token", {
    method: "POST",
    signal,
    body: new URLSearchParams(data),
  });
async function connect(
  { client_id, client_secret },
  open,
  signal,
  onCallback = () => {},
  loginHint,
) {
  signal?.throwIfAborted();
  if (!client_id?.endsWith(".apps.googleusercontent.com") || !client_secret)
    throw Error("데스크톱 앱용 OAuth JSON을 선택해 주세요.");
  const verifier = random(),
    state = random();
  let redirect_uri;
  const code = await new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const q = new URL(req.url, "http://localhost").searchParams;
      if (q.get("state") !== state) {
        res.writeHead(400);
        res.end();
        return;
      }
      res.writeHead(200, {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
      });
      res.end(
        q.get("code")
          ? "Mello로 돌아가 계정 연결을 확인하세요. 이 창은 닫아도 됩니다."
          : "로그인이 취소되었습니다. Mello에서 다시 시도하세요.",
      );
      finish(q.get("code"));
    });
    const timer = setTimeout(() => finish(), 180000);
    const cancel = () => finish(null, signal.reason);
    signal?.addEventListener("abort", cancel, { once: true });
    let done = false;
    function finish(value, reason) {
      if (done) return;
      done = true;
      signal?.removeEventListener("abort", cancel);
      onCallback();
      clearTimeout(timer);
      server.close();
      value
        ? resolve(value)
        : reject(
            reason || Error("Google 연결이 취소되었거나 시간이 초과됐습니다."),
          );
    }
    server.once("error", () => finish());
    server.listen(0, "127.0.0.1", () => {
      if (done) {
        server.close();
        return;
      }
      redirect_uri = "http://127.0.0.1:" + server.address().port + "/";
      open(
        "https://accounts.google.com/o/oauth2/v2/auth?" +
          new URLSearchParams({
            client_id,
            redirect_uri,
            ...(loginHint ? { login_hint: loginHint } : {}),
            state,
            response_type: "code",
            access_type: "offline",
            prompt: "select_account consent",
            scope: "https://www.googleapis.com/auth/gmail.modify",
            code_challenge_method: "S256",
            code_challenge: crypto
              .createHash("sha256")
              .update(verifier)
              .digest("base64url"),
          }),
      ).catch(() => finish());
    });
  });
  const { refresh_token } = await token(
    {
      client_id,
      client_secret,
      code,
      redirect_uri,
      code_verifier: verifier,
      grant_type: "authorization_code",
    },
    signal,
  );
  if (!refresh_token) throw Error("Google 재인증이 필요합니다.");
  const a = { client_id, client_secret, refresh_token };
  a.email = (await api(a, "profile", undefined, signal)).emailAddress;
  return a;
}
async function authorize(a, signal) {
  if (!a) throw Error("계정을 다시 연결하세요.");
  if (!a.expiry || a.expiry < Date.now()) {
    const { access_token, expires_in } = await token(
      {
        client_id: a.client_id,
        client_secret: a.client_secret,
        refresh_token: a.refresh_token,
        grant_type: "refresh_token",
      },
      signal,
    );
    a.access = access_token;
    a.expiry = Date.now() + (expires_in - 90) * 1000;
  }
}
async function api(a, url, body, signal) {
  await authorize(a, signal);
  return json("https://gmail.googleapis.com/gmail/v1/users/me/" + url, {
    signal,
    headers: {
      Authorization: "Bearer " + a.access,
      "Content-Type": "application/json",
    },
    ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
  });
}
// The parts of a message that can change after delivery.
function status(m, labels) {
  const has = (k) => !!m.labelIds?.includes(k);
  return {
    star: has("STARRED"),
    unread: has("UNREAD"),
    label: labels
      .find((l) => l.name.startsWith("Mello/") && has(l.id))
      ?.name.slice(6),
    sent: has("SENT"),
    inbox: has("INBOX"),
    spam: has("SPAM"),
  };
}
function unpack(m, email, labels) {
  const headers = (k) =>
    (m.payload.headers || [])
      .filter((h) => h.name.toLowerCase() === k)
      .map((h) => h.value);
  const header = (k) => headers(k)[0] || "";
  const sender = parse(header("from"))[0] || {};
  const displayAddresses = (field) => {
    const raw = headers(field).join(", ");
    const entries = headerAddresses(raw).map((entry) => ({
      ...entry,
      name: mime.decodeWords(entry.name || ""),
    }));
    return addressHeader(entries) || raw;
  };
  const files = [];
  function read(p) {
    const cid = p.headers
      ?.find((h) => h.name.toLowerCase() === "content-id")
      ?.value.trim()
      .replace(/^<|>$/g, "");
    const image = p.mimeType?.startsWith("image/");
    const message = p.mimeType === "message/rfc822";
    const attached = p.headers?.some(
      (h) =>
        h.name.toLowerCase() === "content-disposition" &&
        /^\s*attachment\b/i.test(h.value),
    );
    if (p.filename || (image && cid) || message || attached) {
      const id = p.body?.attachmentId;
      files.push({
        name:
          p.filename ||
          (message
            ? "message.eml"
            : image
              ? "image." + p.mimeType.slice(6).split("+")[0]
              : "attachment-" + (p.partId || "1")),
        size: p.body?.size || 0,
        // Gmail omits the ID when it returns a small file inline and for attached messages.
        ...(id ? { id } : { part: p.partId || "" }),
        ...(image && cid ? { cid } : {}),
      });
      return { text: "" };
    }
    if (p.parts?.length) {
      const bodies = p.parts.map(read);
      // Multipart alternatives are ordered by fidelity, with HTML usually last.
      if (p.mimeType === "multipart/alternative") return preferredPart(bodies);
      return joinMessageParts(bodies);
    }
    if (!p.body?.data || !["text/html", "text/plain"].includes(p.mimeType))
      return { text: "" };
    return messagePart(
      Buffer.from(p.body.data, "base64url").toString(),
      p.mimeType,
    );
  }
  const body = read(m.payload);
  return {
    format,
    id: email + "/" + m.id,
    mid: m.id,
    account: email,
    thread: m.threadId,
    ref: header("message-id"),
    replyTo: parse(header("reply-to"))[0]?.address,
    from: sender.address,
    name:
      mime.decodeWords(sender.name || "") || sender.address || "발신자 없음",
    to: displayAddresses("to"),
    cc: displayAddresses("cc"),
    subject: header("subject") || "(제목 없음)",
    body: body.text.trim() ? body.text : m.snippet || "",
    bodyHtml: body.html,
    files,
    date: Number(m.internalDate),
    ...status(m, labels),
  };
}
async function check(a, previous) {
  const { messages = [] } = await api(
    a,
    "messages?labelIds=INBOX&maxResults=40&fields=messages(id)",
  );
  const cursor = messages.map((m) => m.id);
  // A shorter list after archiving mail can expose older IDs at the bottom.
  const overlap = previous && cursor.findIndex((id) => previous.includes(id));
  return { cursor, changed: !!previous && cursor.length > 0 && overlap !== 0 };
}
async function sync(a, folder, preview, signal, stored) {
  const list = await api(
    a,
    "messages?maxResults=40&q=" +
      encodeURIComponent(folderQuery(folder)) +
      (folder === "spam" ? "&includeSpamTrash=true" : ""),
    undefined,
    signal,
  );
  return details(a, list.messages || [], preview, signal, stored);
}
async function search(a, terms, signal, stored) {
  const params = new URLSearchParams({
    maxResults: "40",
    q: searchQuery(terms),
  });
  if (terms.spam) params.set("includeSpamTrash", "true");
  const list = await api(a, "messages?" + params, undefined, signal);
  return details(a, list.messages || [], null, signal, stored);
}
async function older(a, known, signal, folder, stored) {
  let token;
  const pending = [];
  do {
    const params = new URLSearchParams({
      q: folderQuery(folder),
      maxResults: "500",
      fields: "nextPageToken,messages(id)",
    });
    if (folder === "spam") params.set("includeSpamTrash", "true");
    if (token) params.set("pageToken", token);
    const list = await api(a, "messages?" + params, undefined, signal);
    for (const m of list.messages || []) {
      if (!known.has(a.email + "/" + m.id)) pending.push(m);
      if (pending.length === 40) break;
    }
    token = list.nextPageToken;
  } while (token && pending.length < 40);
  return details(a, pending, null, signal, stored);
}
async function details(a, msgs, preview, signal, stored) {
  if (!msgs.length) return [];
  const { labels } = await api(a, "labels", undefined, signal),
    all = [];
  while (msgs.length) {
    all.push(
      ...(await Promise.all(
        msgs.splice(0, 6).map(async (m) => {
          // Delivered content never changes. Only labels need another request.
          const row = stored?.(m.id);
          const url = "messages/" + m.id;
          if (!row)
            return unpack(
              await api(a, url, undefined, signal),
              a.email,
              labels,
            );
          const latest = await api(
            a,
            url + "?format=minimal&fields=id,labelIds",
            undefined,
            signal,
          );
          return { ...row, ...status(latest, labels) };
        }),
      )),
    );
    if (msgs.length && all.length === 6) preview?.(all);
  }
  return all;
}
async function trash(a, id) {
  await api(a, "messages/" + encodeURIComponent(id) + "/trash", {});
}
async function modify(a, id, addLabelIds, removeLabelIds, label) {
  if (label) {
    const { labels } = await api(a, "labels");
    removeLabelIds = labels
      .filter((l) => l.name.startsWith("Mello/") && l.name !== "Mello/" + label)
      .map((l) => l.id);
    addLabelIds = [
      (
        labels.find((l) => l.name === "Mello/" + label) ||
        (await api(a, "labels", { name: "Mello/" + label }))
      ).id,
    ];
  }
  await api(a, "messages/" + id + "/modify", { addLabelIds, removeLabelIds });
}
async function send(a, mail) {
  const { subject, html, text, ref, thread, attachments = [] } = mail;
  if (!text?.trim()) throw Error("메일 본문을 입력해 주세요.");
  const message = new Composer({
    from: a.email,
    ...recipientFields(mail),
    subject,
    html,
    text,
    inReplyTo: ref,
    references: ref,
    attachments,
    disableFileAccess: true,
    disableUrlAccess: true,
  }).compile();
  // Gmail reads the private envelope recipients from the submitted MIME.
  message.keepBcc = true;
  const raw = await message.build();
  // Large messages exceed the JSON endpoint, so attachments use a media upload.
  if (attachments.length) {
    await authorize(a);
    const boundary = "mello-" + random();
    const part = (type) => `--${boundary}\r\nContent-Type: ${type}\r\n\r\n`;
    return json(
      "https://gmail.googleapis.com/upload/gmail/v1/users/me/messages/send?uploadType=multipart",
      {
        method: "POST",
        timeout: 300000,
        headers: {
          Authorization: "Bearer " + a.access,
          "Content-Type": "multipart/related; boundary=" + boundary,
        },
        body: Buffer.concat([
          Buffer.from(
            part("application/json; charset=UTF-8") +
              JSON.stringify(thread ? { threadId: thread } : {}) +
              "\r\n" +
              part("message/rfc822"),
          ),
          raw,
          Buffer.from(`\r\n--${boundary}--\r\n`),
        ]),
      },
    );
  }
  return api(a, "messages/send", {
    raw: raw.toString("base64url"),
    threadId: thread,
  });
}
async function thread(a, id, stored) {
  const url = "threads/" + encodeURIComponent(id);
  const visible = (messages = []) =>
    messages.filter(
      (m) => !m.labelIds?.some((l) => ["DRAFT", "SPAM", "TRASH"].includes(l)),
    );
  const load = async () => {
    if (stored) {
      const { messages } = await api(
        a,
        url + "?format=minimal&fields=messages(id,labelIds)",
      );
      const rows = visible(messages).map((m) => [m, stored(m.id)]);
      if (rows.every(([, row]) => row))
        return (labels) =>
          rows.map(([m, row]) => ({ ...row, ...status(m, labels) }));
    }
    const { messages } = await api(a, url + "?format=full");
    return (labels) => visible(messages).map((m) => unpack(m, a.email, labels));
  };
  const [build, { labels = [] }] = await Promise.all([
    load(),
    api(a, "labels"),
  ]);
  return build(labels).sort((x, y) => x.date - y.date);
}
async function download(a, mid, file) {
  const url = "messages/" + encodeURIComponent(mid);
  let id = file.id;
  if (!id) {
    if (!/^(?:\d+(?:\.\d+)*)?$/.test(file.part ?? "-"))
      throw Error("Attachment unavailable");
    const find = (p) =>
      (p.partId || "") === file.part
        ? p
        : p.parts?.reduce((found, child) => found || find(child), null);
    const part = find((await api(a, url)).payload);
    if (part?.body?.data) return Buffer.from(part.body.data, "base64url");
    id = part?.body?.attachmentId;
    if (!id) {
      const { raw } = await api(a, url + "?format=raw");
      return section(Buffer.from(raw, "base64url"), file.part);
    }
  }
  const { data } = await api(a, url + "/attachments/" + encodeURIComponent(id));
  return Buffer.from(data, "base64url");
}
module.exports = {
  search,
  download,
  older,
  check,
  thread,
  api,
  connect,
  sync,
  modify,
  trash,
  send,
  unpack,
};
