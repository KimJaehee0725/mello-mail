const { execFile } = require("node:child_process");
// AppleScript notifications do not depend on how Mello is signed. macOS lists
// them under Script Editor. The text is an argument, never part of the script.
const scriptNotice = (body) =>
  new Promise((resolve) => {
    if (process.platform !== "darwin") return resolve(false);
    execFile(
      "/usr/bin/osascript",
      [
        "-e",
        "on run argv",
        "-e",
        'display notification (item 1 of argv) with title "Mello"',
        "-e",
        "end run",
        body,
      ],
      { timeout: 5000 },
      (error) => resolve(!error),
    );
  });
module.exports = { scriptNotice };
