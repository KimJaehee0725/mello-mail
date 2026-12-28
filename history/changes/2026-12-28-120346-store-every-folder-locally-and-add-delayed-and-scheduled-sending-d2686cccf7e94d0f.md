---
type: change
title: "Store every folder locally and add delayed and scheduled sending"
date: "2026-12-28 12:03 +0900"
status: completed
tags: [history, change]
agent: codex
repository: 2026-12-20-ui-ux-062abd2e
git_branch: main
git_head: 4c4b613303c790dd291351bf9c7d570e7fdf5330
record_id: chg-2026-12-28-120346-store-every-folder-locally-and-add-delayed-and-scheduled-sending-d2686cccf7e94d0f
commits: ee1c8389d0ab
---
# Change - Store every folder locally and add delayed and scheduled sending

Date: 2026-12-28 12:03 +0900
Agent: codex
Status: completed
Repository: 2026-12-20-ui-ux-062abd2e
Git Branch: main
Git Head: 4c4b613303c790dd291351bf9c7d570e7fdf5330
Record Id: chg-2026-12-28-120346-store-every-folder-locally-and-add-delayed-and-scheduled-sending-d2686cccf7e94d0f
Commits: ee1c8389d0ab

## Why

The owner saw sent and received folders reload each time and asked to keep downloaded mail. They also asked for scheduled sending and an undo delay that is on by default and managed in Settings.

## How

Cache all folders, conversations and search results in the encrypted store, with folder flags in file names and a limit of 2000 messages per account instead of the 30-day expiry. Syncs reuse stored bodies and request only labels and flags. A persistent outbox in the main process holds mail for 3 minutes by default or until a chosen time, marks items before delivery, and never retries automatically.

## Files

-

## Validation

- All 9 suites passed. A real Electron run on Linux with mocked Gmail passed, covering cancelled quit, restart, outbox restore and stored folders offline. Both 2.1.0 archives passed checksum and content checks.

## Risks / Follow-Ups

Not checked with real Gmail accounts or on a Mac, including the quit dialog and sleep. Scheduled mail needs Mello running at its time. Local mail no longer expires by age.

## Git Status Snapshot

```text
M README.md
 M docs/setup.md
 M history/CONTEXT.md
 M package-lock.json
 M package.json
 M src/main/gmail.cjs
 M src/main/imap.cjs
 M src/main/inbox-cache.cjs
 M src/main/main.cjs
 M src/main/message-text.cjs
 M src/main/preload.cjs
 M src/renderer/style.css
 M src/renderer/ui.jsx
 M tests/background.test.cjs
 M tests/imap.test.cjs
 M tests/mac-launch.cjs
?? src/main/outbox.cjs
?? src/renderer/schedule.jsx
?? tests/outbox.test.cjs
```

## Commits

- `ee1c8389d0ab` 2026-12-28 12:03 - Store every folder locally and add delayed and scheduled sending

