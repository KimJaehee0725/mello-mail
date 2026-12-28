const { Menu } = require("electron");
// Electron shows no menu on a right click unless the app builds one.
function items(w, params) {
  const contents = w.webContents;
  const { editFlags, isEditable, selectionText } = params;
  const list = [];
  if (params.mediaType === "image" && params.hasImageContents) {
    list.push({
      label: "이미지 복사",
      click: () => contents.copyImageAt(params.x, params.y),
    });
    if (/^(?:https:|data:image\/)/i.test(params.srcURL))
      list.push({
        label: "이미지 저장…",
        click: () => contents.downloadURL(params.srcURL),
      });
  }
  const text = [];
  if (isEditable)
    text.push({ role: "cut", label: "오려두기", enabled: editFlags.canCut });
  if (isEditable || selectionText.trim())
    text.push({ role: "copy", label: "복사하기", enabled: editFlags.canCopy });
  if (isEditable)
    text.push(
      { role: "paste", label: "붙여넣기", enabled: editFlags.canPaste },
      { role: "selectAll", label: "전체 선택" },
    );
  if (list.length && text.length) list.push({ type: "separator" });
  return [...list, ...text];
}
module.exports = (w) =>
  w.webContents.on("context-menu", (_, params) => {
    const template = items(w, params);
    if (template.length) Menu.buildFromTemplate(template).popup({ window: w });
  });
module.exports.items = items;
