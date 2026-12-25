# Development

## Repository layout

| Directory | Contents |
| --- | --- |
| [src/main](../src/main) | Electron main process, preload bridge, IMAP, SMTP, Gmail OAuth, message handling, and Codex integration |
| [src/renderer](../src/renderer) | React interface, conversation timeline, styling, and sample messages |
| [tests](../tests) | IMAP, SMTP, and OAuth loopback tests, browser interactions, and mocked account integration |
| [scripts](../scripts) | HTML bundling, macOS packaging, icon creation, and ZIP generation |
| [assets](../assets) | Application icon, sample portraits, and Codex license |
| [history](../history/PROJECT_MAP.md) | Project records and decisions |

Run commands from the repository root. Install dependencies with `npm ci` on Node.js 22.12 or newer. The interface and example messages are in Korean.

| Command | Purpose |
| --- | --- |
| `npm start` | Build the interface and launch Electron |
| `npm run build` | Bundle the browser demo into `dist/Mello.html` |
| `npm test` | Build the demo once, then run every `tests/*.test.cjs` suite in parallel on Linux x86-64 |
| `npm run mac:prepare` | Download the packaging tools, Electron archives, and Codex binaries |
| `npm run mac:package` | Create both Mac archives and checksums under `dist/` |

The tests use Chromium and simulated services. They do not establish that live Google authorization, ChatGPT requests, or Gatekeeper checks work on macOS. The browser tests also produce screenshots in `dist/`. Review them before updating the examples in `docs/images/`.

## Google configuration

Follow [Google sign-in](setup.md#google-sign-in) to register a desktop client. Omit the environment variable to let users choose IMAP or import a desktop client on their Mac. For a configured build, point it to a desktop client file outside the repository.

```sh
export MELLO_GOOGLE_CLIENT_FILE="$HOME/.config/mello/desktop-client.json"
npm start
```

The same variable works with `npm run mac:package`. The packager copies only the desktop client fields. Anyone with the app can extract those fields. Never bundle server credentials or user tokens. Keep personal builds and credentials out of Git.

For ChatGPT features during development, install the official Codex CLI with `npm install -g @openai/codex@0.179.0`. The packaged app includes the CLI.

## Native release checks

The manual **Build Mello for Mac** workflow runs on macOS 15. It builds both architectures without Google credentials, applies an ad hoc signature, verifies the extracted archives, and launches the native app with a temporary profile. The smoke test imports fictional registration data and checks persistence after restart. The resulting artifact includes the two ZIPs, the standalone browser demo, and checksums. Publishing a release is a separate step.

## Linux cross-build

Use Linux x86-64 with Bash, curl, Python 3, tar, and sha256sum. Run the preparation command once before packaging. Dependencies and temporary working files live under `out/`. The packaging script stages production dependencies and app files in a fresh directory, signs the app bundles ad hoc, and preserves macOS symlinks in the ZIPs.

Run `(cd dist && sha256sum -c SHA256SUMS.txt)` to check the generated files. Publish the ZIPs, HTML, and checksums as GitHub release assets. The cross-build does not include Apple Developer ID signing, notarization, or macOS ASAR integrity enforcement.

## References and credits

- [Apple Mail](https://support.apple.com/guide/mail/change-viewing-settings-cpmlprefview/mac), [Spark](https://sparkmailapp.com/features/smart_inbox), and [Twobird](https://www.twobird.com/) informed the inbox layout and reply flow.
- [Google desktop OAuth](https://developers.google.com/identity/protocols/oauth2/native-app) and [Gmail threads](https://developers.google.com/workspace/gmail/api/guides/threads) describe account access and conversation retrieval.
- [Codex authentication](https://developers.openai.com/codex/auth/) and [non-interactive execution](https://developers.openai.com/codex/noninteractive/) cover the ChatGPT integration. Codex is distributed under its [Apache 2.0 license](../assets/Codex-LICENSE).
- Sample portraits come from [Random User](https://randomuser.me/). Names and email content are fictional.
