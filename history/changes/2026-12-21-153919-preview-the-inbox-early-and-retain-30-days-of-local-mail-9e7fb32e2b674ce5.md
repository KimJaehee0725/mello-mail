---
type: change
title: "Preview the inbox early and retain 30 days of local mail"
date: "2026-12-21 15:39 +0900"
status: completed
tags: [history, change]
agent: codex
repository: 2026-12-20-ui-ux-062abd2e
git_branch: main
git_head: 1533950046cdee94d0fe7349c9f69e7e2e2c5605
record_id: chg-2026-12-21-153919-preview-the-inbox-early-and-retain-30-days-of-local-mail-9e7fb32e2b674ce5
commits: a0c0420771a5
---
# Change - Preview the inbox early and retain 30 days of local mail

Date: 2026-12-21 15:39 +0900
Agent: codex
Status: completed
Repository: 2026-12-20-ui-ux-062abd2e
Git Branch: main
Git Head: 1533950046cdee94d0fe7349c9f69e7e2e2c5605
Record Id: chg-2026-12-21-153919-preview-the-inbox-early-and-retain-30-days-of-local-mail-9e7fb32e2b674ce5
Commits: a0c0420771a5

## Why

Avoid waiting for both inboxes, preserve older bodies beyond the initial 40 and check for arrivals after closing the window.

## How

Read twelve encrypted local messages, stream an early Gmail batch, load older mail on demand and expire only local inbox records by delivery date. Close the renderer and poll IDs or IMAP status on a configurable schedule.

## Files

- src/main/inbox-cache.cjs
- src/main/background.cjs
- src/renderer/ui.jsx

## Validation

- npm test passed with a six-message preview, 55 retained records, exact expiry boundary, polling backoff, cancellation, IMAP status and OAuth fixtures. npm audit clean.

## Risks / Follow-Ups

Older local snapshots can be stale. Sleep may delay checks. No real accounts used.

## Git Status Snapshot

```text
M README.md
 M docs/setup.md
 M package-lock.json
 M package.json
 M src/main/gmail.cjs
 M src/main/imap.cjs
 M src/main/main.cjs
 M src/main/preload.cjs
 M src/renderer/style.css
 M src/renderer/ui.jsx
 M tests/imap.test.cjs
 M tests/mac-launch.cjs
?? src/main/background.cjs
?? src/main/inbox-cache.cjs
?? tests/background.test.cjs
```

## Commits

- `a0c0420771a5` 2026-12-21 15:39 - Speed up inbox startup and add low-power background checks and 30-day local history

