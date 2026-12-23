const paddingRun = /[\u034f\u00ad\u200b\u2060\ufeff \t\u00a0]+/g;
const hiddenStyle =
  /(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*hidden)\s*(?:!important\s*)?(?:;|$)/i;

// Newsletter preheaders often insert repeated invisible characters to fill the
// inbox preview. Keep isolated combining characters and normal word spacing.
function stripNewsletterPadding(text) {
  if (!text.includes("\u034f")) return text;
  return text
    .split("\n")
    .flatMap((line) => {
      const cleaned = line.replace(paddingRun, (run, start) => {
        if ((run.match(/\u034f/g) || []).length < 3) return run;
        return start > 0 && start + run.length < line.length ? " " : "";
      });
      return cleaned !== line && !cleaned.trim() ? [] : [cleaned];
    })
    .join("\n");
}

function hidesMailContent(style) {
  return hiddenStyle.test(style || "");
}

module.exports = { stripNewsletterPadding, hidesMailContent };
