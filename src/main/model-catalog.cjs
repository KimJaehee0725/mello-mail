const { execFile } = require("node:child_process");
const readline = require("node:readline");

const modelId = (value) =>
  typeof value === "string" && /^[a-z0-9][a-z0-9._-]{0,127}$/i.test(value);
const effortId = (value) =>
  typeof value === "string" && /^[a-z][a-z0-9_-]{0,31}$/i.test(value);

async function listModels(executable, options) {
  const child = execFile(
    executable,
    [
      "-c",
      'forced_login_method="chatgpt"',
      "-c",
      'sandbox_mode="read-only"',
      "-c",
      'approval_policy="never"',
      "app-server",
      "--listen",
      "stdio://",
    ],
    { ...options, timeout: 20000, maxBuffer: 4e6 },
    () => {},
  );
  child.stdin.on("error", () => {});
  // Keep the account response internal. Only picker data crosses the Electron bridge.
  const lines = readline.createInterface({ input: child.stdout });
  const iterator = lines[Symbol.asyncIterator]();
  let id = 0;
  function send(message) {
    child.stdin.write(JSON.stringify(message) + "\n");
  }
  async function request(method, params) {
    const requestId = ++id;
    send({ method, id: requestId, params });
    while (true) {
      const { value, done } = await iterator.next();
      if (done) throw Error("Codex 연결이 종료되었습니다.");
      const response = JSON.parse(value);
      if (response.id !== requestId) continue;
      if (response.error || !response.result) throw Error("Codex 응답 오류");
      return response.result;
    }
  }
  try {
    await request("initialize", {
      clientInfo: {
        name: "mello",
        title: "Mello",
        version: require("../../package.json").version,
      },
    });
    send({ method: "initialized" });
    const { account } = await request("account/read", { refreshToken: false });
    if (account?.type !== "chatgpt") return { signedIn: false, models: [] };

    const models = new Map();
    let cursor = null;
    const cursors = new Set();
    do {
      const page = await request("model/list", {
        cursor,
        limit: 50,
        includeHidden: false,
      });
      for (const entry of page.data) {
        if (
          entry.hidden ||
          !modelId(entry.model) ||
          (entry.inputModalities && !entry.inputModalities.includes("text"))
        )
          continue;
        const efforts = [
          ...new Set(
            (entry.supportedReasoningEfforts || [])
              .map((option) => option.reasoningEffort)
              .filter(effortId),
          ),
        ];
        models.set(entry.model, {
          id: entry.model,
          name: entry.displayName || entry.model,
          isDefault: entry.isDefault === true,
          defaultEffort: efforts.includes(entry.defaultReasoningEffort)
            ? entry.defaultReasoningEffort
            : "",
          efforts,
        });
      }
      cursor = page.nextCursor;
      if (cursor && cursors.has(cursor)) throw Error("반복된 페이지");
      cursors.add(cursor);
    } while (cursor);
    return { signedIn: true, models: [...models.values()] };
  } catch {
    throw Error(
      "Codex에서 모델 목록을 가져오지 못했습니다. 연결을 확인하고 다시 시도해 주세요.",
    );
  } finally {
    lines.close();
    child.stdin.end();
    child.kill();
  }
}

module.exports = { listModels, modelId, effortId };
