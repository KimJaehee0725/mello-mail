const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("mail", {
  onPreview(fn) {
    const receive = (_, rows) => fn(rows);
    ipcRenderer.on("inbox-preview", receive);
    return () => ipcRenderer.removeListener("inbox-preview", receive);
  },
  ...Object.fromEntries(
    [
      "state",
      "connect",
      "configureGoogle",
      "cancelGoogle",
      "reopenGoogle",
      "googleGuide",
      "forget",
      "sync",
      "older",
      "thread",
      "modify",
      "trash",
      "send",
      "save",
      "login",
      "status",
      "ai",
      "modelCatalog",
      "download",
      "chooseDownloadFolder",
      "openLink",
      "logout",
    ].map((k) => [k, (...args) => ipcRenderer.invoke(k, ...args)]),
  ),
});
