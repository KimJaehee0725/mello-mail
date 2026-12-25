const maxBytes = 12 * 1024 * 1024;
const signatures = [
  [
    "image/png",
    (b) => b.subarray(0, 8).toString("latin1") === "\x89PNG\r\n\x1a\n",
  ],
  ["image/jpeg", (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
  ["image/gif", (b) => /^GIF8[79]a$/.test(b.subarray(0, 6).toString("latin1"))],
  ["image/bmp", (b) => b.subarray(0, 2).toString("latin1") === "BM"],
  [
    "image/webp",
    (b) =>
      b.subarray(0, 4).toString("latin1") === "RIFF" &&
      b.subarray(8, 12).toString("latin1") === "WEBP",
  ],
];
// Identify embedded images from their bytes instead of the sender's MIME type.
function imageData(bytes) {
  const type = signatures.find(([, matches]) => matches(bytes))?.[0];
  if (!type || bytes.length > maxBytes) return null;
  return `data:${type};base64,${bytes.toString("base64")}`;
}

// Remote images load without cookies, a referrer or an app-specific user agent.
function privateImages(session) {
  session.setUserAgent(
    session
      .getUserAgent()
      .replace(/\s(?:mello-mail|Mello|Electron)\/\S+/gi, ""),
  );
  const urls = ["http://*/*", "https://*/*"];
  session.webRequest.onBeforeSendHeaders({ urls }, (details, done) => {
    const requestHeaders = { ...details.requestHeaders };
    for (const name of Object.keys(requestHeaders))
      if (/^(?:cookie|referer|origin)$/i.test(name))
        delete requestHeaders[name];
    done({ requestHeaders });
  });
  session.webRequest.onHeadersReceived({ urls }, (details, done) => {
    const responseHeaders = { ...details.responseHeaders };
    for (const name of Object.keys(responseHeaders))
      if (/^set-cookie$/i.test(name)) delete responseHeaders[name];
    done({ responseHeaders });
  });
}
module.exports = { imageData, privateImages };
