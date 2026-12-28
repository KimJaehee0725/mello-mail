---
type: change
title: "Add an image viewer and keep mail checks running during AI classification"
date: "2026-12-28 17:47 +0900"
status: completed
tags: [history, change]
agent: codex
repository: 2026-12-20-ui-ux-062abd2e
git_branch: main
git_head: 4e490ed4c57f5dbce014f129270644faa649a673
record_id: chg-2026-12-28-174753-add-an-image-viewer-and-keep-mail-checks-running-during-ai-class-264054bd8e9d4fc0
commits: 2452246a9bbb
---
# Change - Add an image viewer and keep mail checks running during AI classification

Date: 2026-12-28 17:47 +0900
Agent: codex
Status: completed
Repository: 2026-12-20-ui-ux-062abd2e
Git Branch: main
Git Head: 4e490ed4c57f5dbce014f129270644faa649a673
Record Id: chg-2026-12-28-174753-add-an-image-viewer-and-keep-mail-checks-running-during-ai-class-264054bd8e9d4fc0
Commits: 2452246a9bbb

## Why

Pictures in mail could not be enlarged, copied or saved. Periodic checks were skipped while AI classification held the refresh lock, and failed checks were silent.

## How

Full-window viewer with zoom, pinch and drag for message images and image attachments; right-click menu; classification runs outside the refresh lock; main process schedules checks every 3 minutes and on focus and wake; the inbox shows the last check or its error; one failing account no longer slows checks for the other; App Nap disabled in the Mac bundle. Version 2.2.0.

## Files

- README.md
- docs/setup.md
- history/CONTEXT.md
- package.json
- package-lock.json
- scripts/pack.sh
- assets/Info.plist
- src/main/background.cjs
- src/main/context-menu.cjs
- src/main/main.cjs
- src/main/preload.cjs
- src/renderer/image-viewer.jsx
- src/renderer/message-body.jsx
- src/renderer/style.css
- src/renderer/ui.jsx
- tests/background.test.cjs
- tests/reader.test.cjs
- tests/polling.test.cjs

## Validation

- The skipped check was reproduced before the fix. All 10 suites passed. Electron on Linux with mocked Gmail passed for wake check, right-click menu and image save. Both Mac ZIPs passed checksum, integrity, version and App Nap key checks.

## Risks / Follow-Ups

Not run on a real Mac or real Gmail. Image copy could not be confirmed because the headless Linux clipboard held no image. App Nap was a suspected, unconfirmed contributor. Whether macOS notifications appear with an ad hoc signature is unknown; the Dock bounces if they fail.

## Git Status Snapshot

```text
M README.md
 M docs/setup.md
 M history/CONTEXT.md
 M package-lock.json
 M package.json
 M scripts/pack.sh
 M src/main/background.cjs
 M src/main/main.cjs
 M src/main/preload.cjs
 M src/renderer/message-body.jsx
 M src/renderer/style.css
 M src/renderer/ui.jsx
 M tests/background.test.cjs
 M tests/reader.test.cjs
?? assets/Info.plist
?? src/main/context-menu.cjs
?? src/renderer/image-viewer.jsx
?? tests/polling.test.cjs
```

## Commits

- `2452246a9bbb` 2026-12-28 17:47 - Add an image viewer and keep mail checks running during classification

