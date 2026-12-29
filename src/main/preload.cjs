const { contextBridge, ipcRenderer, webUtils } = require("electron");
contextBridge.exposeInMainWorld("mail", {
  onPreview(fn) {
    const receive = (_, rows) => fn(rows);
    ipcRenderer.on("inbox-preview", receive);
    return () => ipcRenderer.removeListener("inbox-preview", receive);
  },
  onCheck(fn) {
    const receive = () => fn();
    ipcRenderer.on("check", receive);
    return () => ipcRenderer.removeListener("check", receive);
  },
  onOutbox(fn) {
    const receive = (_, update) => fn(update);
    ipcRenderer.on("outbox", receive);
    return () => ipcRenderer.removeListener("outbox", receive);
  },
  onCommand(fn) {
    const receive = (_, name) => fn(name);
    ipcRenderer.on("command", receive);
    return () => ipcRenderer.removeListener("command", receive);
  },
  // Only files the user dropped have a path. The page never sees it.
  attachDropped: (files) =>
    ipcRenderer.invoke(
      "attachPaths",
      Array.from(files, (file) => webUtils.getPathForFile(file)).filter(
        Boolean,
      ),
    ),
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
      "local",
      "search",
      "image",
      "attach",
      "arrived",
      "testNotice",
      "badge",
      "thread",
      "modify",
      "trash",
      "send",
      "queue",
      "unqueue",
      "sendNow",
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
