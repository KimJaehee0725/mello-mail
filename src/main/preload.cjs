const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld(
  "mail",
  Object.fromEntries(
    [
      "state",
      "connect",
      "configureGoogle",
      "googleGuide",
      "forget",
      "sync",
      "thread",
      "modify",
      "send",
      "save",
      "login",
      "status",
      "ai",
      "download",
      "logout",
    ].map((k) => [k, (...args) => ipcRenderer.invoke(k, ...args)]),
  ),
);
