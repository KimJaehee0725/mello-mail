const {
  app,
  Notification,
  net,
  BrowserWindow,
  ipcMain,
  safeStorage,
  dialog,
  powerMonitor,
  shell,
  session,
} = require("electron");
const { imageData, privateImages } = require("./images.cjs");
let imapModule;
const imap = () => (imapModule ||= require("./imap.cjs"));
const { scriptNotice } = require("./script-notice.cjs");
const fs = require("node:fs"),
  path = require("node:path"),
  gmail = require("./gmail.cjs"),
  { format } = require("./message-text.cjs");
app.setName("Mello");
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.whenReady().then(() => {
    const home = app.getPath("userData"),
      file = path.join(home, "mail.bin");
    const cache = require("./inbox-cache.cjs")(
      path.join(home, "inbox-cache"),
      safeStorage,
    );
    let db = { accounts: [], prefs: {} };
    try {
      if (fs.existsSync(file))
        db = JSON.parse(safeStorage.decryptString(fs.readFileSync(file)));
    } catch {
      dialog.showErrorBox("Mello", "키체인에서 저장 데이터를 열 수 없습니다.");
      app.quit();
      return;
    }
    function write(next = db) {
      const blob = safeStorage.encryptString(JSON.stringify(next));
      fs.writeFileSync(file + ".temp", blob, { mode: 0o600 });
      fs.renameSync(file + ".temp", file);
    }
    const account = (email) => db.accounts.find((a) => a.email === email);
    const google = require("./google-client.cjs");
    const bundled = path.join(__dirname, "google-client.json");
    const source = app.isPackaged
      ? bundled
      : process.env.MELLO_GOOGLE_CLIENT_FILE || bundled;
    let client =
      db.client ||
      (db.accounts.some((a) => a.client_id) &&
        google.desktop(db.accounts.find((a) => a.client_id)));
    if (!db.client && fs.existsSync(source)) client = google.read(source);
    function transport(email) {
      const a = account(email);
      if (!a) throw Error("계정을 다시 연결하세요.");
      return a.method === "imap" ? imap() : gmail;
    }
    const fetchFile = (email, mid, file) =>
      transport(email).download(account(email), mid, file);
    db.attachments ||= {};
    db.outbox ||= [];
    const outgoing = require("./outgoing.cjs")(
      db.attachments,
      () => write(),
      ({ account, mid, file }) => fetchFile(account, mid, file),
    );
    try {
      outgoing.prune([
        ...["live", "demo"].flatMap((key) =>
          Object.values(db.prefs[key]?.drafts || {}),
        ),
        ...db.outbox.map((item) => item.mail),
      ]);
    } catch {}
    const deliver = async (email, { attachments, ...m }, files) =>
      transport(email).send(account(email), {
        ...m,
        attachments: files || (await outgoing.resolve(attachments)),
      });
    const report = (update) => {
      const w = BrowserWindow.getAllWindows()[0];
      if (w && !w.isDestroyed())
        w.webContents.send("outbox", { items: outbox.list(), ...update });
    };
    const outbox = require("./outbox.cjs")({
      items: db.outbox,
      persist: () => write(),
      deliver,
      resolve: outgoing.resolve,
      online: () => net.isOnline(),
      changed: () => report(),
      finished: (done) => {
        report({ done });
        if (done.error && !BrowserWindow.getFocusedWindow())
          announce("메일을 보내지 못했습니다. 보낼 편지함을 확인하세요.");
      },
    });
    let connecting = false;
    let pendingGoogle;
    function cancelGoogle() {
      pendingGoogle?.controller.abort(Error("Google 로그인을 취소했습니다."));
    }
    function setClient(selected) {
      write({ ...db, client: selected });
      db.client = client = selected;
    }
    const state = () => ({
      googleReady: !!client,
      googleRegistration: client?.client_id?.split(".")[0].slice(-6),
      imapAccounts: db.accounts
        .filter((a) => a.method === "imap")
        .map((a) => a.email),
      accounts: db.accounts.map((a) => a.email),
      prefs: db.prefs,
      downloadsPath: app.getPath("downloads"),
    });
    function cached(fn, fallback) {
      if (db.prefs.cache === false) return fallback;
      try {
        return fn();
      } catch {
        return fallback;
      }
    }
    // Messages parsed by an earlier version, or without a body, are downloaded again.
    function stored(email) {
      const find = cached(() => cache.lookup(email));
      return (mid) => {
        const row = cached(() => find?.(mid));
        return row?.format === format && (row.body || row.bodyHtml)
          ? row
          : undefined;
      };
    }
    // An account removed or a setting turned off meanwhile must not write files.
    function keepLocal(a, rows) {
      if (account(a?.email) === a) cached(() => cache.append(rows));
      return rows;
    }
    const sweep = () => cached(() => cache.sweep(db.accounts));
    sweep();
    setInterval(sweep, 3600000).unref();
    let foreground;
    const mailReads = new Set();
    async function readMail(read) {
      // Reconcile changes confirmed while this request was in flight.
      const request = { removed: new Set(), unread: new Map() };
      mailReads.add(request);
      try {
        return await read((rows) =>
          rows
            .filter((row) => !request.removed.has(row.id))
            .map((row) =>
              request.unread.has(row.id)
                ? { ...row, unread: request.unread.get(row.id) }
                : row,
            ),
        );
      } finally {
        mailReads.delete(request);
      }
    }
    const handlers = {
      state: () => ({
        ...state(),
        outbox: outbox.list(),
        cached: cached(() => cache.read(db.accounts, [], 12), []),
      }),
      local: (folder) =>
        cached(() => cache.read(db.accounts, [], 100, folder), []),
      older: (email, exclude, folder) =>
        readMail(async (keep) => {
          const accounts = db.accounts.filter(
            (a) => !email || a.email === email,
          );
          const local = cached(
            () => cache.read(accounts, exclude, 40, folder),
            [],
          );
          if (local.length) return local;
          const known = new Set(exclude);
          const signal = foreground.signal;
          const results = await Promise.allSettled(
            accounts.map(async (a) => {
              const rows = await transport(a.email).older(
                a,
                known,
                signal,
                folder,
                stored(a.email),
              );
              if (signal.aborted || account(a.email) !== a) return [];
              return keepLocal(a, keep(rows));
            }),
          );
          const rows = results.flatMap((r) => r.value || []);
          const error = results.find((r) => r.status === "rejected");
          if (!rows.length && error) throw error.reason;
          return keep(rows);
        }),
      search: (email, terms) =>
        readMail(async (keep) => {
          const a = account(email);
          const rows = await transport(email).search(
            a,
            terms,
            foreground.signal,
            stored(email),
          );
          return keepLocal(a, keep(rows));
        }),
      image: async (email, mid, file) =>
        imageData(await fetchFile(email, mid, file)),
      attach: async () => {
        const { canceled, filePaths } = await dialog.showOpenDialog({
          title: "첨부할 파일 선택",
          properties: ["openFile", "multiSelections"],
        });
        return canceled ? [] : outgoing.add(filePaths);
      },
      attachPaths: (paths) => outgoing.add(paths),
      badge: (count) =>
        app.dock?.setBadge(count > 0 ? (count > 99 ? "99+" : `${count}`) : ""),
      arrived: (count) => {
        if (BrowserWindow.getFocusedWindow() || db.prefs.notify === false)
          return;
        announce(`새 메일 ${count}통이 도착했습니다.`);
      },
      testNotice: () => announce("알림이 정상적으로 표시됩니다."),
      ...require("./ai.cjs")(home, () => db.prefs),
      chooseDownloadFolder: async () => {
        const { canceled, filePaths } = await dialog.showOpenDialog({
          title: "첨부파일 기본 저장 폴더",
          defaultPath: db.prefs.downloadFolder || app.getPath("downloads"),
          properties: ["openDirectory", "createDirectory"],
        });
        return canceled ? null : filePaths[0];
      },
      openLink: (href) => {
        const url = new URL(href);
        if (!["https:", "http:"].includes(url.protocol))
          throw Error("이 링크는 열 수 없습니다.");
        return shell.openExternal(url.href);
      },
      save: (prefs) => {
        write({ ...db, prefs });
        if (prefs.cache === false && db.prefs.cache !== false) cache.remove();
        db.prefs = prefs;
      },
      googleGuide: async (step) => {
        const links = {
          passwords: "https://myaccount.google.com/apppasswords",
          twoStep:
            "https://myaccount.google.com/signinoptions/two-step-verification",
          api: "https://console.cloud.google.com/apis/library/gmail.googleapis.com",
          audience: "https://console.cloud.google.com/auth/audience",
          clients: "https://console.cloud.google.com/auth/clients",
        };
        if (!Object.hasOwn(links, step))
          throw Error("지원하지 않는 설정입니다.");
        await shell.openExternal(links[step]);
      },
      cancelGoogle,
      reopenGoogle: async () => {
        const url = pendingGoogle?.url;
        if (!url) throw Error("Google 응답을 확인하고 있습니다.");
        await shell.openExternal(url);
      },
      configureGoogle: async (manual) => {
        if (connecting) throw Error("진행 중인 로그인을 먼저 취소하세요.");
        if (manual) {
          setClient(google.desktop(manual));
          return state();
        }
        const pick = await dialog.showOpenDialog({
          title: "Google OAuth · 데스크톱 앱 JSON 선택",
          filters: [{ name: "Google OAuth", extensions: ["json"] }],
          properties: ["openFile"],
        });
        if (!pick.canceled) {
          const selected = google.read(pick.filePaths[0]);
          if (connecting) throw Error("진행 중인 로그인을 먼저 취소하세요.");
          setClient(selected);
        }
        return state();
      },
      connect: async (credentials, reauthEmail) => {
        if (!client && !credentials)
          throw Error("먼저 Google 데스크톱 앱 JSON을 등록하세요.");
        if (connecting)
          throw Error("브라우저에서 진행 중인 로그인을 완료해 주세요.");
        connecting = true;
        try {
          if (
            credentials &&
            db.accounts.length >= 2 &&
            !account(credentials.email.trim().toLowerCase())
          )
            throw Error("계정은 두 개까지 연결할 수 있습니다.");
          let a;
          if (credentials)
            a = await imap().connect(credentials.email, credentials.password);
          else {
            const registration = reauthEmail
              ? google.desktop(account(reauthEmail))
              : client;
            const request = { controller: new AbortController(), url: null };
            pendingGoogle = request;
            const { signal } = request.controller;
            try {
              a = await gmail.connect(
                registration,
                (url) => {
                  request.url = url;
                  return shell.openExternal(url);
                },
                signal,
                () => {
                  request.url = null;
                },
                reauthEmail,
              );
              signal.throwIfAborted();
              if (reauthEmail && a.email !== reauthEmail)
                throw Error("재인증할 계정과 같은 주소를 선택하세요.");
              if (!reauthEmail && account(a.email))
                throw Error(
                  "이미 연결된 계정입니다. 다른 Google 계정을 선택하세요.",
                );
            } catch (error) {
              if (signal.aborted) return { ...state(), cancelled: true };
              throw error;
            } finally {
              pendingGoogle = null;
            }
          }
          if (!account(a.email) && db.accounts.length >= 2)
            throw Error("계정은 두 개까지 연결할 수 있습니다.");
          const accounts = db.accounts.slice();
          const index = accounts.findIndex((item) => item.email === a.email);
          if (index < 0) accounts.push(a);
          else accounts[index] = a;
          try {
            write({ ...db, accounts });
          } catch (e) {
            imapModule?.close(a);
            throw e;
          }
          if (index >= 0) imapModule?.close(db.accounts[index]);
          db.accounts = accounts;
          const window = BrowserWindow.getAllWindows()[0];
          window?.show();
          window?.focus();
          return state();
        } finally {
          connecting = false;
        }
      },
      forget: (email) => {
        const accounts = db.accounts.filter((a) => a.email !== email);
        const prefs = structuredClone(db.prefs);
        if (prefs.live?.drafts) {
          for (const [key, draft] of Object.entries(prefs.live.drafts)) {
            if (draft.account === email) delete prefs.live.drafts[key];
          }
        }
        if (prefs.live?.signatures) delete prefs.live.signatures[email];
        if (prefs.live?.primary === email) delete prefs.live.primary;
        if (!accounts.length) prefs.auto = false;
        write({ ...db, accounts, prefs });
        imapModule?.close(account(email));
        db.accounts = accounts;
        db.prefs = prefs;
        cache.remove(email);
        outbox.forget(email);
        write();
        return state();
      },
      thread: (email, id) =>
        readMail(async (keep) => {
          const a = account(email);
          const rows = await transport(email).thread(a, id, stored(email));
          return keepLocal(a, keep(rows));
        }),
      sync: (email, folder) =>
        readMail(async (keep) => {
          const a = account(email);
          const w = BrowserWindow.getAllWindows()[0];
          const snapshot = await transport(email).sync(
            a,
            folder,
            (partial) => {
              if (
                folder === "inbox" &&
                account(email) === a &&
                w &&
                !w.isDestroyed()
              )
                w.webContents.send("inbox-preview", keep(partial));
            },
            foreground.signal,
            stored(email),
          );
          const rows = keep(snapshot);
          if (
            account(email) === a &&
            db.prefs.cache !== false &&
            !w?.isDestroyed()
          )
            cached(() => cache.update(email, rows, snapshot, folder));
          return rows;
        }),
      trash: async (email, mid) => {
        await transport(email).trash(account(email), mid);
        for (const { removed } of mailReads) removed.add(email + "/" + mid);
        cached(() => cache.forgetMessage(email, mid));
      },
      modify: async (email, mid, add = [], remove = [], label) => {
        const a = account(email);
        await transport(email).modify(a, mid, add, remove, label);
        if (account(email) === a) {
          if (add.includes("UNREAD") || remove.includes("UNREAD"))
            for (const { unread } of mailReads)
              unread.set(email + "/" + mid, !remove.includes("UNREAD"));
          cached(() => cache.patch(email, mid, add, remove, label));
        }
      },
      send: (email, mail) => deliver(email, mail),
      queue: (email, mail, options) => {
        if (!account(email)) throw Error("계정을 다시 연결하세요.");
        return outbox.add(email, mail, options);
      },
      unqueue: (id) => outbox.cancel(id),
      sendNow: (id) => outbox.sendNow(id),
      download: async (email, id, f) => {
        const fallback = app.getPath("downloads");
        const chosen = db.prefs.downloadFolder;
        const info =
          typeof chosen === "string" && path.isAbsolute(chosen)
            ? await fs.promises.stat(chosen).catch(() => null)
            : null;
        const filename = path.basename(f.name.replaceAll("\\", "/"));
        const { filePath } = await dialog.showSaveDialog({
          defaultPath: path.join(
            info?.isDirectory() ? chosen : fallback,
            filename && filename !== "." && filename !== ".."
              ? filename
              : "attachment",
          ),
        });
        if (!filePath) return;
        await fs.promises.writeFile(filePath, await fetchFile(email, id, f));
        return true;
      },
    };
    for (const [name, fn] of Object.entries(handlers))
      ipcMain.handle(name, (_, ...args) => fn(...args));
    privateImages(session.defaultSession);
    session.defaultSession.setPermissionRequestHandler((_, p, cb) => cb(false));
    let quitting = false;
    const watcher = require("./background.cjs")({
      accounts: () => db.accounts,
      check: (a, cursor) => {
        if (!net.isOnline()) throw Error("offline");
        return transport(a.email).check(a, cursor);
      },
      notify: () => {
        app.dock?.setBadge("•");
        announce("받은편지함에 새 메일이 있습니다.");
      },
    });
    // Hold notifications until they finish, or their click handler is collected.
    const notes = new Set();
    // Resolves to "shown", "script", "waiting" or "failed".
    function announce(body) {
      return new Promise((resolve) => {
        if (!Notification.isSupported()) return resolve("failed");
        const note = new Notification({ title: "Mello", body, silent: true });
        notes.add(note);
        if (notes.size > 20) notes.delete(notes.values().next().value);
        note.once("click", open);
        note.once("close", () => notes.delete(note));
        note.once("show", () => resolve("shown"));
        // macOS can refuse an app without a Developer ID.
        note.once("failed", async () => {
          notes.delete(note);
          app.dock?.bounce("informational");
          resolve((await scriptNotice(body)) ? "script" : "failed");
        });
        setTimeout(() => resolve("waiting"), 5000);
        note.show();
      });
    }
    function open() {
      if (quitting) return;
      const current = BrowserWindow.getAllWindows()[0];
      if (current) {
        current.show();
        current.focus();
      } else create();
    }
    let asking = false;
    async function finishSending() {
      asking = true;
      try {
        const count = outbox.delayed().length;
        const { response } = await dialog.showMessageBox({
          type: "question",
          message: `아직 보내지 않은 메일이 ${count}통 있습니다.`,
          detail: "나중에 보내기를 선택하면 다음에 Mello를 열 때 전송합니다.",
          buttons: ["지금 보내고 종료", "나중에 보내기", "취소"],
          defaultId: 0,
          cancelId: 2,
        });
        if (response === 2) return;
        if (response === 0 && !(await outbox.flush())) {
          dialog.showErrorBox(
            "Mello",
            "보내지 못한 메일이 있어 종료하지 않았습니다. 인터넷 연결과 보낼 편지함을 확인하세요.",
          );
          return open();
        }
        quitting = true;
        app.quit();
      } finally {
        asking = false;
      }
    }
    app.on("before-quit", (e) => {
      if (!quitting && outbox.delayed().length) {
        e.preventDefault();
        if (!asking) finishSending();
        return;
      }
      quitting = true;
      watcher.stop();
    });
    app.on("window-all-closed", () => {
      if (quitting) return;
      if (
        process.platform !== "darwin" ||
        !db.accounts.length ||
        (db.prefs.background === 0 && !outbox.list().length)
      )
        return app.quit();
      // Queued mail still goes out while the window is closed.
      if (db.prefs.background !== 0) watcher.start(db.prefs.background ?? 5);
    });
    // The page's own timers slow down while it is hidden, so the schedule is here.
    function checkMail() {
      const w = BrowserWindow.getAllWindows()[0];
      if (w && !w.isDestroyed()) w.webContents.send("check");
    }
    setInterval(checkMail, 180000);
    for (const event of ["resume", "unlock-screen"])
      powerMonitor.on(event, () => {
        // The network often returns a few seconds after the Mac wakes.
        for (const wait of [3000, 20000]) setTimeout(checkMail, wait);
      });
    function create() {
      watcher.stop();
      app.dock?.setBadge("");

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
      w.webContents.on("did-start-navigation", cancelGoogle);
      foreground = new AbortController();
      require("./context-menu.cjs")(w);
      w.on("focus", checkMail);
      w.on("closed", () => {
        foreground.abort();
        cancelGoogle();
      });
      w.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
      w.webContents.on("will-navigate", (e) => e.preventDefault());
      w.loadFile(path.join(app.getAppPath(), "dist", "Mello.html"));
    }
    require("./menu.cjs")((command) => {
      const w = BrowserWindow.getAllWindows()[0];
      if (w) w.webContents.send("command", command);
      open();
    });
    create();
    outbox.start();
    app.on("activate", open);
    app.on("second-instance", open);
  });
}
