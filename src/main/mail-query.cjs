// Gmail search expressions shared by the API and X-GM-RAW over IMAP.
const categories = ["업무", "개인", "일정", "뉴스레터", "결제"];
const folders = new Map([
  ["sent", "in:sent"],
  ["star", "is:starred"],
  ["spam", "in:spam"],
  ["archive", "-in:inbox -in:sent -in:drafts"],
  ...categories.map((name) => [name, `label:"Mello/${name}" -in:drafts`]),
]);
const folderQuery = (folder) => folders.get(folder) || "in:inbox";

function searchQuery({ text = "", sender = "", from, through, spam } = {}) {
  const line = (value) =>
    String(value)
      .replace(/[\x00-\x1f\x7f]+/g, " ")
      .trim()
      .slice(0, 500);
  const name = line(sender)
    .replace(/["(){}]/g, " ")
    .trim();
  // Epoch seconds keep the reader's local dates. Gmail reads plain dates as PST.
  const day = (value) =>
    Number.isFinite(value) ? Math.floor(value / 1000) : null;
  const start = day(from);
  const end = day(through);
  const terms = [
    line(text) && "(" + line(text) + ")",
    name && `from:("${name}")`,
    start !== null && "after:" + (start - 1),
    end !== null && "before:" + end,
  ].filter(Boolean);
  if (!terms.length) throw Error("검색어나 필터를 입력해 주세요.");
  return terms.join(" ") + (spam ? " in:spam" : " -in:drafts");
}
module.exports = { categories, folderQuery, searchQuery };
