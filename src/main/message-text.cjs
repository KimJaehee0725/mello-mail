const { compile } = require("html-to-text");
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
  return normalizeLines(convert(normalizeLines(html)));
}

module.exports = { htmlToText, normalizeLines };
