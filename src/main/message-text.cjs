const { compile } = require("html-to-text");
const {
  stripNewsletterPadding,
  hidesMailContent,
} = require("./mail-content.cjs");
const normalizeLines = (text) => text.replace(/\r\n?/g, "\n");

function inlineBreaks(nodes = []) {
  return nodes.flatMap((node) => {
    if (node.type === "text")
      return normalizeLines(node.data)
        .split("\n")
        .flatMap((data, i) => [
          ...(i ? [{ type: "tag", name: "br", attribs: {} }] : []),
          { type: "text", data },
        ]);
    if (node.type === "tag" && node.name !== "pre" && node.children?.length)
      return [{ ...node, children: inlineBreaks(node.children) }];
    return [node];
  });
}

const convert = compile({
  wordwrap: false,
  formatters: {
    mailBlock(node, walk, builder, { breaks = 0, cell = false }) {
      const whiteSpace = node.attribs?.style || "";
      if (hidesMailContent(whiteSpace)) return;
      const isPre =
        /(?:^|;)\s*white-space\s*:\s*(?:pre(?:-wrap|-line)?|break-spaces)\s*(?:!important\s*)?(?:;|$)/i.test(
          whiteSpace,
        );
      // Inline spans keep their surrounding spaces when explicit breaks are walked.
      if (isPre && node.name === "span")
        return walk(inlineBreaks(node.children), builder);
      if (breaks || isPre)
        builder.openBlock({ isPre, leadingLineBreaks: breaks });
      walk(node.children, builder);
      if (breaks || isPre) builder.closeBlock({ trailingLineBreaks: breaks });
      if (cell) builder.addInline(" ");
    },
  },
  selectors: [
    { selector: "[hidden]", format: "skip" },
    { selector: "img", format: "skip" },
    { selector: "body", format: "mailBlock" },
    { selector: "span", format: "mailBlock" },
    { selector: "div", format: "mailBlock", options: { breaks: 1 } },
    { selector: "p", format: "mailBlock", options: { breaks: 2 } },
    {
      selector: "tr",
      format: "block",
      options: { leadingLineBreaks: 1, trailingLineBreaks: 1 },
    },
    { selector: "td", format: "mailBlock", options: { cell: true } },
    { selector: "th", format: "mailBlock", options: { cell: true } },
  ],
});

function htmlToText(html) {
  const text = normalizeLines(convert(normalizeLines(html)));
  const cleaned = stripNewsletterPadding(text);
  return cleaned === text ? text : cleaned.replace(/^\n+|\n+$/g, "");
}

// Keep rich bodies bounded in IPC, React state and the encrypted inbox cache.
const maxHtmlBytes = 256 * 1024;
const fitHtml = (html) =>
  Buffer.byteLength(html) <= maxHtmlBytes ? html : undefined;
const imageSource = /<img\b[^>]*\ssrc\s*=\s*["']?\s*(?:https?:|cid:)/i;
function messagePart(value, type) {
  if (type === "text/html") {
    const text = htmlToText(value);
    // Some newsletters are a single picture. Keep those even without any text.
    const html =
      text.trim() || imageSource.test(value) ? fitHtml(value) : undefined;
    return { text, html };
  }
  return { text: stripNewsletterPadding(normalizeLines(value)) };
}

function joinMessageParts(parts) {
  const readable = parts.filter((part) => part.text.trim() || part.html);
  if (!readable.length) return { text: "" };
  if (readable.length === 1) return readable[0];
  const text = readable
    .map((part) => part.text)
    .filter((value) => value.trim())
    .join("\n\n");
  if (!readable.some((part) => part.html)) return { text };
  const html = readable
    .map(
      (part) =>
        part.html ||
        '<div style="white-space: pre-wrap">' +
          part.text
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;") +
          "</div>",
    )
    .join("<hr>");
  return { text, html: fitHtml(html) };
}

// A picture-only HTML alternative borrows its readable text from the plain one.
function preferredPart(parts) {
  const best = parts.findLast((part) => part.text.trim() || part.html);
  if (!best) return { text: "" };
  if (best.text.trim()) return best;
  const text = parts.findLast((part) => part.text.trim())?.text || "";
  return { text, html: best.html };
}

// Raise this when parsing changes, so stored messages are downloaded once more.
const format = 1;
module.exports = {
  format,
  messagePart,
  joinMessageParts,
  preferredPart,
  htmlToText,
  normalizeLines,
};
