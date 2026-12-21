---
type: change
title: "Organize the source tree and publish English project documentation"
date: "2026-12-21 13:29 +0900"
status: completed
tags: [history, change]
agent: codex
repository: 2026-12-20-ui-ux-062abd2e
git_branch: main
git_head: 9a08a8903e68020c3b15f5caf7761cacf3425981
record_id: chg-2026-12-21-132902-organize-the-source-tree-and-publish-english-project-documentati-a344ad748fbb4441
commits: d73e90be22fc
---
# Change - Organize the source tree and publish English project documentation

Date: 2026-12-21 13:29 +0900
Agent: codex
Status: completed
Repository: 2026-12-20-ui-ux-062abd2e
Git Branch: main
Git Head: 9a08a8903e68020c3b15f5caf7761cacf3425981
Record Id: chg-2026-12-21-132902-organize-the-source-tree-and-publish-english-project-documentati-a344ad748fbb4441
Commits: d73e90be22fc

## Why

Make the preview easy to find and separate desktop code, rendering, tests, and packaging.

## How

Move Electron and React files into src, separate scripts and tests, update all entry points, and document setup, data sharing, and builds in English. Preserve the Korean interface and prior Git history.

## Files

- README.md
- docs/setup.md
- docs/development.md
- package.json
- scripts/pack.sh
- src/main/main.cjs

## Validation

- npm test and audit passed. Both Mac ZIPs passed integrity checks. Verified both packaged entry points and the unchanged demo digest.

## Risks / Follow-Ups

Live sign-in and macOS execution remain unverified. The published preview assets were preserved.

## Git Status Snapshot

```text
M .gitignore
 M README.md
R  assets/11.jpg -> assets/demo/11.jpg
R  assets/32.jpg -> assets/demo/32.jpg
R  assets/44.jpg -> assets/demo/44.jpg
R  assets/52.jpg -> assets/demo/52.jpg
R  assets/65.jpg -> assets/demo/65.jpg
R  assets/68.jpg -> assets/demo/68.jpg
 M history/CONTEXT.md
 M history/INDEX.md
 M history/PROJECT_MAP.md
 M history/changes/2026-12-21-041416-mello-mac-gmail-0f088d55551b465d.md
 M history/changes/2026-12-21-042016-mello-google-5c84e3236d1244a1.md
 M history/changes/2026-12-21-132045-mello-github-cdae8578d0a54c13.md
 M history/daily/2026-12-21.md
 M package.json
RM build.cjs -> scripts/build.cjs
R  icon.py -> scripts/icon.py
RM pack.sh -> scripts/pack.sh
RM prepare.sh -> scripts/prepare.sh
R  zipapp.py -> scripts/zipapp.py
R  ai.cjs -> src/main/ai.cjs
R  gmail.cjs -> src/main/gmail.cjs
RM google-client.cjs -> src/main/google-client.cjs
RM main.cjs -> src/main/main.cjs
R  preload.cjs -> src/main/preload.cjs
RM sample.js -> src/renderer/sample.js
R  style.css -> src/renderer/style.css
R  thread.jsx -> src/renderer/thread.jsx
R  ui.jsx -> src/renderer/ui.jsx
R  test.cjs -> tests/desktop.test.cjs
RM integration.cjs -> tests/integration.test.cjs
RM oauth-test.cjs -> tests/oauth.test.cjs
?? docs/
```

## Commits

- `d73e90be22fc` 2026-12-21 13:29 - Organize Electron and React sources and document Mello in English

