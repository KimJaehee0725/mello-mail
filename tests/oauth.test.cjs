const assert = require("node:assert/strict"),
  crypto = require("node:crypto");
const { connect } = require("../src/main/gmail.cjs");
const { desktop } = require("../src/main/google-client.cjs");
const fetchLocal = global.fetch;
const config = desktop({
  client_id: "test.apps.googleusercontent.com",
  client_secret: "test-only",
  other: "unused",
});
assert.equal(Object.keys(config).length, 2);
assert.throws(() => desktop({}));
let auth, challenge;
global.fetch = async (url, { body }) => {
  if (url.endsWith("/profile"))
    return Response.json({ emailAddress: "test@example.org" });
  assert.equal(url, "https://oauth2.googleapis.com/token");
  if (body.get("grant_type") === "authorization_code") {
    assert.equal(body.get("code"), "mock");
    challenge = crypto
      .createHash("sha256")
      .update(body.get("code_verifier"))
      .digest("base64url");
    return Response.json({ refresh_token: "mock-refresh" });
  }
  return Response.json({ access_token: "mock-access", expires_in: 3600 });
};
(async () => {
  const controller = new AbortController();
  let stoppedUrl;
  await assert.rejects(
    connect(
      config,
      async (link) => {
        stoppedUrl = new URL(link).searchParams.get("redirect_uri");
        controller.abort(Error("cancelled"));
      },
      controller.signal,
    ),
    /cancelled/,
  );
  await assert.rejects(fetchLocal(stoppedUrl));
  const account = await connect(config, async (link) => {
    auth = new URL(link);
    const callback = new URL(auth.searchParams.get("redirect_uri"));
    callback.searchParams.set("state", "mismatch");
    assert.equal((await fetchLocal(callback)).status, 400);
    callback.searchParams.set("state", auth.searchParams.get("state"));
    callback.searchParams.set("code", "mock");
    await fetchLocal(callback);
  });
  assert.equal(auth.origin, "https://accounts.google.com");
  assert.equal(auth.searchParams.get("code_challenge"), challenge);
  assert.equal(auth.searchParams.get("prompt"), "select_account consent");
  assert.equal(account.email, "test@example.org");
  console.log("Mock OAuth loopback, state, PKCE and refresh passed");
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
