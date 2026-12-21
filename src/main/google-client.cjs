const fs = require("node:fs");
function desktop(value) {
  const { client_id, client_secret } = value || {};
  if (
    typeof client_id !== "string" ||
    !/^[-a-zA-Z0-9_]+\.apps\.googleusercontent\.com$/.test(client_id) ||
    typeof client_secret !== "string" ||
    !client_secret.trim()
  )
    throw Error("Mello용 Google 데스크톱 앱 등록 정보를 확인하세요.");
  return { client_id, client_secret };
}
function read(file) {
  try {
    return desktop(JSON.parse(fs.readFileSync(file, "utf8")).installed);
  } catch {
    throw Error(
      "파일을 읽을 수 없습니다. Google Cloud에서 다운로드한 데스크톱 앱용 OAuth JSON을 선택하세요.",
    );
  }
}
module.exports = { desktop, read };
if (require.main === module) {
  const dest = process.argv[2];
  if (!dest) throw Error("Missing staged client destination");
  fs.rmSync(dest, { force: true });
  if (process.env.MELLO_GOOGLE_CLIENT_FILE) {
    const installed = read(process.env.MELLO_GOOGLE_CLIENT_FILE);
    fs.writeFileSync(dest, JSON.stringify({ installed }), { mode: 0o600 });
  } else console.warn("Using on-device Google desktop client registration.");
}
