const {
  app,
  BrowserWindow,
  ipcMain,
  safeStorage,
  dialog,
  shell,
  session,
} = require("electron");
const fs = require("node:fs"),
  path = require("node:path"),
  gmail = require("./gmail.cjs");
app.setName("Mello");
app.whenReady().then(() => {
  const home = app.getPath("userData"),
    file = path.join(home, "mail.bin");
  let db = { accounts: [], prefs: {} };
  try {
    if (fs.existsSync(file))
      db = JSON.parse(safeStorage.decryptString(fs.readFileSync(file)));
  } catch {
    dialog.showErrorBox("Mello", "키체인에서 저장 데이터를 열 수 없습니다.");
    app.quit();
    return;
  }
  function write() {
    const blob = safeStorage.encryptString(JSON.stringify(db));
    fs.writeFileSync(file + ".temp", blob, { mode: 0o600 });
    fs.renameSync(file + ".temp", file);
  }
  const account = (email) => db.accounts.find((a) => a.email === email);
  const google = require("./google-client.cjs");
  const bundled = path.join(__dirname, "google-client.json");
  const source = app.isPackaged
    ? bundled
    : process.env.MELLO_GOOGLE_CLIENT_FILE || bundled;
  let client = db.client || (db.accounts[0] && google.desktop(db.accounts[0]));
  if (fs.existsSync(source)) client = google.read(source);
  let connecting = false;
  const state = () => ({
    googleReady: !!client,
    accounts: db.accounts.map((a) => a.email),
    prefs: db.prefs,
  });
  const handlers = {
    state,
    ...require("./ai.cjs")(home),
    save: (prefs) => {
      db.prefs = prefs;
      write();
    },
    configureGoogle: async () => {
      if (client) return state();
      const pick = await dialog.showOpenDialog({
        title: "개발자 설정 · Mello 데스크톱 클라이언트",
        filters: [{ name: "Google OAuth", extensions: ["json"] }],
        properties: ["openFile"],
      });
      if (!pick.canceled) {
        client = google.read(pick.filePaths[0]);
        db.client = client;
        write();
      }
      return state();
    },
    connect: async () => {
      if (!client)
        throw Error("아직 Google에 등록되지 않은 체험용 빌드입니다.");
      if (connecting)
        throw Error("브라우저에서 진행 중인 로그인을 완료해 주세요.");
      connecting = true;
      try {
        const a = await gmail.connect(client, (url) => shell.openExternal(url));
        if (!account(a.email) && db.accounts.length >= 2)
          throw Error("계정은 두 개까지 연결할 수 있습니다.");
        const previous = account(a.email);
        if (previous) Object.assign(previous, a);
        else db.accounts.push(a);
        write();
        return state();
      } finally {
        connecting = false;
      }
    },
    forget: (email) => {
      db.accounts = db.accounts.filter((a) => a.email !== email);
      write();
      return state();
    },
    thread: (email, id) => gmail.thread(account(email), id),
    sync: (email, folder) => gmail.sync(account(email), folder),
    modify: (email, ...args) => gmail.modify(account(email), ...args),
    send: (email, m) => gmail.send(account(email), m),
    download: async (email, id, f) => {
      const { filePath } = await dialog.showSaveDialog({
        defaultPath: path.basename(f.name),
      });
      if (!filePath) return;
      const result = await gmail.api(
        account(email),
        "messages/" + id + "/attachments/" + f.id,
      );
      await fs.promises.writeFile(
        filePath,
        Buffer.from(result.data, "base64url"),
      );
    },
  };
  for (const [name, fn] of Object.entries(handlers))
    ipcMain.handle(name, (_, ...args) => fn(...args));
  session.defaultSession.setPermissionRequestHandler((_, p, cb) => cb(false));
  function create() {
    const w = new BrowserWindow({
      width: 1390,
      height: 900,
      minWidth: 1010,
      minHeight: 660,
      titleBarStyle: "hiddenInset",
      trafficLightPosition: { x: 19, y: 19 },
      webPreferences: {
        preload: path.join(__dirname, "preload.cjs"),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
      },
    });
    w.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    w.webContents.on("will-navigate", (e) => e.preventDefault());
    w.loadFile(path.join(app.getAppPath(), "dist", "Mello.html"));
  }
  create();
  app.on("activate", () => {
    if (!BrowserWindow.getAllWindows().length) create();
  });
});
app.on("window-all-closed", () => app.quit());
