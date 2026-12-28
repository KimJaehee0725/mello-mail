const mime = require("libmime");

function split(raw) {
  const end = /\r?\n\r?\n/.exec(raw);
  const head = end ? raw.slice(0, end.index) : raw;
  const body = end ? raw.slice(end.index + end[0].length) : "";
  const unfolded = head.replace(/\r?\n[ \t]+/g, " ");
  const header = (name) =>
    unfolded
      .split(/\r?\n/)
      .find((line) => line.toLowerCase().startsWith(name + ":"))
      ?.slice(name.length + 1)
      .trim() || "";
  return { header, body };
}
// Gmail returns no data for an attached message, so read it from the raw source.
// The path is a Gmail part ID, which counts the children of each multipart from 0.
module.exports = function section(source, path) {
  let node = split(source.toString("latin1"));
  for (const index of path.split(".").filter(Boolean)) {
    const { value, params } = mime.parseHeaderValue(
      node.header("content-type"),
    );
    if (!/^multipart\//i.test(value) || !params.boundary)
      throw Error("Attachment unavailable");
    const children = [];
    let current;
    for (const line of node.body.split(/(?<=\n)/)) {
      const text = line.trimEnd();
      if (text === "--" + params.boundary + "--") break;
      if (text === "--" + params.boundary) children.push((current = []));
      else current?.push(line);
    }
    const child = children[index];
    if (!child) throw Error("Attachment unavailable");
    // The line break before a boundary belongs to the boundary.
    node = split(child.join("").replace(/\r?\n$/, ""));
  }
  const encoding = node.header("content-transfer-encoding").toLowerCase();
  if (encoding === "base64") return Buffer.from(node.body, "base64");
  if (encoding === "quoted-printable")
    return require("libqp").decode(node.body);
  return Buffer.from(node.body, "latin1");
};
