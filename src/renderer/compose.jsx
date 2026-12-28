import DOMPurify from "dompurify";
import { listedFiles } from "./message-body";
import { recipients, headerAddresses } from "../main/recipients.cjs";

const escape = (text) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
const fullDate = (m) =>
  m.date
    ? new Date(m.date).toLocaleString("ko-KR", {
        dateStyle: "long",
        timeStyle: "short",
      })
    : m.time || "";
const person = (m) =>
  m.name && m.name !== m.from ? `${m.name} <${m.from}>` : m.from || m.name;

// The original keeps its own layout when it is forwarded, without active content.
const cleanOriginal = (html) =>
  DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ["style", "form", "input", "button", "select", "textarea"],
    FORBID_ATTR: ["id", "class"],
  });
const textBlock = (text) =>
  `<div style="white-space:pre-wrap">${escape(text)}</div>`;

export const fileKey = (file) => file.size + "/" + file.name;
// Files stay in Gmail until sending. Only images the quoted body still shows are
// embedded. Anything else remains a visible attachment.
function originalFiles(m) {
  const listed = new Set(
    listedFiles({
      files: m.files || [],
      bodyHtml: m.bodyHtml && cleanOriginal(m.bodyHtml),
    }),
  );
  return (m.files || []).map((file, i) => ({
    id: "original-" + i,
    name: file.name,
    size: file.size,
    source: { account: m.account, mid: m.mid, file },
    ...(listed.has(file) ? {} : { cid: file.cid }),
  }));
}
// People who did not receive the original cannot open its attachments.
function hasNewReader(draft, contacts) {
  const { original: m } = draft;
  const seen = new Set(
    [
      m.account,
      m.from,
      m.replyTo,
      ...[m.to, m.cc].flatMap((x) => headerAddresses(x).map((y) => y.address)),
    ].map((x) => x?.toLowerCase()),
  );
  return [draft.to, draft.cc, draft.bcc].some((value) => {
    let list;
    try {
      list = recipients(value, contacts);
    } catch {
      return false; // An address is still being typed.
    }
    return list.some((x) => !seen.has(x.address.toLowerCase()));
  });
}
// Original attachments of a reply. They follow the recipients until the writer decides.
export function replyFiles(draft, contacts) {
  if (!draft.original) return { available: 0, carried: false, files: [] };
  const all = originalFiles(draft.original);
  const available = all.filter((x) => !x.cid).length;
  const carried =
    available > 0 &&
    (draft.carryFiles ??
      (!!draft.includeOriginal && hasNewReader(draft, contacts)));
  return {
    available,
    carried,
    files: all.filter((x) =>
      x.cid
        ? draft.includeOriginal
        : carried && !draft.droppedFiles?.includes(fileKey(x)),
    ),
  };
}
// A cached message may list fewer files than Gmail does. Add what was missing.
export function withFreshOriginal(draft, m) {
  const update = {
    files: m.files,
    body: m.body || (draft.forward || draft.original).body,
    bodyHtml: m.bodyHtml,
  };
  if (draft.original)
    return {
      ...draft,
      original: { ...draft.original, ...update },
    };
  const known = new Set((draft.forward.files || []).map(fileKey));
  const kept = new Set(
    draft.attachments
      .filter((x) => x.source)
      .map((x) => fileKey(x.source.file)),
  );
  return {
    ...draft,
    forward: { ...draft.forward, ...update },
    attachments: [
      ...originalFiles(m).filter(({ source: { file } }) => {
        const key = fileKey(file);
        return kept.has(key) || !known.has(key);
      }),
      ...draft.attachments.filter((x) => !x.source),
    ],
  };
}

export function forwardDraft(m) {
  return {
    subject: "Fwd: " + m.subject.replace(/^(?:fwd?:\s*)+/i, ""),
    attachments: originalFiles(m),
    forward: {
      account: m.account,
      mid: m.mid,
      files: m.files,
      name: m.name,
      from: m.from,
      to: m.to,
      cc: m.cc,
      date: m.date,
      time: m.time,
      subject: m.subject,
      body: m.body,
      bodyHtml: m.bodyHtml,
    },
  };
}

// Text added below what the person wrote and their signature.
export function quotedOriginal(draft) {
  const { forward, original } = draft;
  if (forward) {
    const header = [
      ["From", person(forward)],
      ["Date", fullDate(forward)],
      ["Subject", forward.subject],
      ["To", forward.to],
      ["Cc", forward.cc],
    ]
      .filter(([, value]) => value)
      .map(([name, value]) => name + ": " + value);
    const title = "---------- Forwarded message ----------";
    return {
      text: "\n\n" + [title, ...header].join("\n") + "\n\n" + forward.body,
      html:
        '<div style="margin-top:20px">' +
        [title, ...header].map(escape).join("<br>") +
        "</div><br>" +
        (forward.bodyHtml
          ? cleanOriginal(forward.bodyHtml)
          : textBlock(forward.body)),
    };
  }
  if (!original || !draft.includeOriginal) return { text: "", html: "" };
  const intro = `${fullDate(original)}, ${person(original)}님이 작성:`;
  return {
    text:
      "\n\n" +
      intro +
      "\n" +
      original.body
        .split("\n")
        .map((line) => "> " + line)
        .join("\n"),
    html:
      `<div style="margin-top:20px">${escape(intro)}</div>` +
      '<blockquote style="margin:8px 0;padding-left:12px;border-left:2px solid #ccc">' +
      (original.bodyHtml
        ? cleanOriginal(original.bodyHtml)
        : textBlock(original.body)) +
      "</blockquote>",
  };
}

export const hasText = (html) =>
  !!html
    ?.replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .trim();
// Opening and closing the composer should not leave empty drafts behind.
export const isBlank = (draft) =>
  !hasText(draft.html) &&
  !draft.attachments?.length &&
  !draft.forward &&
  (!!draft.original ||
    (!draft.to && !draft.cc && !draft.bcc && !draft.subject));

export const mentionsAttachment = (text) =>
  /첨부|attached|attachment/i.test(text);
export const fileSize = (size = 0) =>
  size > 1e6
    ? (size / 1048576).toFixed(1) + " MB"
    : Math.ceil(size / 1024) + " KB";
