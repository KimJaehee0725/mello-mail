---
type: change
title: "Add a Spam folder and a notification fallback"
date: "2026-12-29 19:37 +0900"
status: completed
tags: [history, change]
agent: codex
repository: 2026-12-20-ui-ux-062abd2e
git_branch: main
git_head: 603b3e26a25f4ed749f92cb165ad67d8d39a3b17
record_id: chg-2026-12-29-193719-add-a-spam-folder-and-a-notification-fallback-73d01998ec2e4cdd
commits: 57a03c7e6007
---
# Change - Add a Spam folder and a notification fallback

Date: 2026-12-29 19:37 +0900
Agent: codex
Status: completed
Repository: 2026-12-20-ui-ux-062abd2e
Git Branch: main
Git Head: 603b3e26a25f4ed749f92cb165ad67d8d39a3b17
Record Id: chg-2026-12-29-193719-add-a-spam-folder-and-a-notification-fallback-73d01998ec2e4cdd
Commits: 57a03c7e6007

## Why

The owner needs to review spam, and Mello does not appear in the macOS notification list because the ad hoc signature is refused.

## How

Spam folder over OAuth and IMAP with local storage, search, blocked external images and an undoable Not spam action. Refused notifications go through osascript, and Settings has a notification test. Version 2.3.0.

## Files

- docs/setup.md
- history/CONTEXT.md
- package-lock.json
- package.json
- src/main/gmail.cjs
- src/main/imap.cjs
- src/main/inbox-cache.cjs
- src/main/mail-query.cjs
- src/main/main.cjs
- src/main/preload.cjs
- src/renderer/message-body.jsx
- src/renderer/style.css
- src/renderer/thread.jsx
- src/renderer/ui.jsx
- tests/background.test.cjs
- tests/imap.test.cjs
- tests/mac-launch.cjs
- tests/outgoing.test.cjs
- tests/reader.test.cjs
- src/main/script-notice.cjs

## Validation

- All 10 suites and two Linux Electron runs with mocked Gmail passed. Both Mac ZIPs passed checksum, integrity and version checks.

## Risks / Follow-Ups

The AppleScript fallback and real Gmail spam were not tested on a Mac; the macOS launch test covers the fallback at the next release. Such notifications appear under Script Editor and clicking one does not open Mello.

## Git Status Snapshot

```text
M docs/setup.md
 M history/CONTEXT.md
 M package-lock.json
 M package.json
 M src/main/gmail.cjs
 M src/main/imap.cjs
 M src/main/inbox-cache.cjs
 M src/main/mail-query.cjs
 M src/main/main.cjs
 M src/main/preload.cjs
 M src/renderer/message-body.jsx
 M src/renderer/style.css
 M src/renderer/thread.jsx
 M src/renderer/ui.jsx
 M tests/background.test.cjs
 M tests/imap.test.cjs
 M tests/mac-launch.cjs
 M tests/outgoing.test.cjs
 M tests/reader.test.cjs
?? src/main/script-notice.cjs
```

## Commits

- `57a03c7e6007` 2026-12-29 19:37 - Add a Spam folder and a notification fallback

