const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { listModels } = require("../src/main/model-catalog.cjs");

async function test() {
  const folder = await fs.mkdtemp(
    path.join(os.tmpdir(), "mello-codex-fixture-"),
  );
  const executable = path.join(folder, "codex");
  try {
    await fs.writeFile(
      executable,
      `#!/usr/bin/env node
const assert = require("node:assert/strict");
const readline = require("node:readline");
assert(process.argv.includes("app-server"));
assert(process.argv.includes('forced_login_method="chatgpt"'));
assert(process.argv.includes("stdio://"));
let initialized = false;
readline.createInterface({ input: process.stdin }).on("line", line => {
  const { id, method, params } = JSON.parse(line);
  function send(result) { console.log(JSON.stringify({ id, result })); }
  if (method === "initialize") send({ userAgent: "test" });
  else if (method === "initialized") initialized = true;
  else if (method === "account/read") {
    assert(initialized);
    send({account: process.env.TEST_ACCOUNT === "signed-out"
      ? null
      : { type: "chatgpt", email: "fixture@example.org", planType: "plus" }});
  } else if (method === "model/list") {
    assert.notEqual(process.env.TEST_ACCOUNT, "signed-out");
    assert.equal(params.includeHidden, false);
    if (process.env.TEST_ACCOUNT === "error") {
      console.log(JSON.stringify({id, error: {code: -32603, message: "private details"}}));
    } else if (!params.cursor) {
      const model = process.env.TEST_ACCOUNT === "alternate" ? "alternate-model" : "new-model";
      send({data: [{
        model, displayName: "Account model", isDefault: true,
        supportedReasoningEfforts: [{reasoningEffort: "low"},{reasoningEffort: "xhigh"}],
        defaultReasoningEffort: "low"
      }], nextCursor: "next"});
    } else {
      assert.equal(params.cursor, "next");
      send({data: [
        {model: "second-model", displayName: "Second model", supportedReasoningEfforts: []},
        {model: "hidden-model", hidden: true},
        {model: "image-only", inputModalities: ["image"]}
      ], nextCursor: null});
    }
  }
});
`,
      { mode: 0o700 },
    );
    const run = (TEST_ACCOUNT) =>
      listModels(executable, {
        cwd: folder,
        env: { ...process.env, CODEX_HOME: folder, TEST_ACCOUNT },
      });
    assert.deepEqual(await run("signed-out"), { signedIn: false, models: [] });
    const catalog = await run("first");
    assert.deepEqual(catalog, {
      signedIn: true,
      models: [
        {
          id: "new-model",
          name: "Account model",
          isDefault: true,
          defaultEffort: "low",
          efforts: ["low", "xhigh"],
        },
        {
          id: "second-model",
          name: "Second model",
          isDefault: false,
          defaultEffort: "",
          efforts: [],
        },
      ],
    });
    assert.equal((await run("alternate")).models[0].id, "alternate-model");
    await assert.rejects(run("error"), /모델 목록을 가져오지 못했습니다/);
    console.log(
      "Codex catalog protocol, per-account results, pagination and effort options passed",
    );
  } finally {
    await fs.rm(folder, { recursive: true, force: true });
  }
}

test().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
