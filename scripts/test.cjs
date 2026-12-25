// The suites are independent, so run them together after a single build.
const { spawn } = require("node:child_process");
const { readdirSync } = require("node:fs");
const path = require("node:path");
const dir = path.join(__dirname, "../tests");
const suites = readdirSync(dir).filter((name) => name.endsWith(".test.cjs"));
Promise.all(
  suites.map(
    (name) =>
      new Promise((done) => {
        let output = "";
        const child = spawn(process.execPath, [path.join(dir, name)], {
          cwd: path.join(__dirname, ".."),
        });
        for (const stream of [child.stdout, child.stderr])
          stream.on("data", (data) => (output += data));
        child.on("close", (code) => {
          console.log(`${code ? "FAIL" : "ok  "} ${name}\n${output.trimEnd()}`);
          done(code);
        });
      }),
  ),
).then((codes) => {
  process.exitCode = codes.some(Boolean) ? 1 : 0;
});
