import DOMPurify from "dompurify";
import { listedFiles } from "./message-body";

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

export function forwardDraft(m) {
  const listed = new Set(listedFiles(m));
  return {
    subject: "Fwd: " + m.subject.replace(/^(?:fwd?:\s*)+/i, ""),
    attachments: (m.files || []).map((file, i) => ({
      id: "original-" + i,
      name: file.name,
      size: file.size,
      source: { account: m.account, mid: m.mid, file },
      ...(listed.has(file) ? {} : { cid: file.cid }),
    })),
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
      textBlock(original.body) +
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
