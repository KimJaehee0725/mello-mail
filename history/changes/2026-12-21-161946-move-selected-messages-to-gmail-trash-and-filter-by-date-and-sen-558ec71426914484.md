---
type: change
title: "Move selected messages to Gmail Trash and filter by date and sender"
date: "2026-12-21 16:19 +0900"
status: completed
tags: [history, change]
agent: codex
repository: 2026-12-20-ui-ux-062abd2e
git_branch: main
git_head: cb308e89eb499ed29b046aadc1e11584d120c1aa
record_id: chg-2026-12-21-161946-move-selected-messages-to-gmail-trash-and-filter-by-date-and-sen-558ec71426914484
commits: 53c9e0d5cdfd
---
# Change - Move selected messages to Gmail Trash and filter by date and sender

Date: 2026-12-21 16:19 +0900
Agent: codex
Status: completed
Repository: 2026-12-20-ui-ux-062abd2e
Git Branch: main
Git Head: cb308e89eb499ed29b046aadc1e11584d120c1aa
Record Id: chg-2026-12-21-161946-move-selected-messages-to-gmail-trash-and-filter-by-date-and-sen-558ec71426914484
Commits: 53c9e0d5cdfd

## Why

Let users clean up both inboxes and narrow existing mail search.

## How

Apply inclusive local calendar dates and sender filters to the loaded folder. Confirm per-message Trash moves, keep failed selections for retry and evict successful moves from the local cache.

## Files

- src/renderer/ui.jsx
- src/main/main.cjs
- src/main/imap.cjs

## Validation

- npm test passed with two-account partial failure and retry, sender and end-date filtering, Gmail Trash endpoint, IMAP UID MOVE and isolated cache eviction.

## Risks / Follow-Ups

Search applies to the loaded list. IMAP requires the Trash folder to be visible and MOVE available.

## Git Status Snapshot

```text
M README.md
 M docs/setup.md
 M package-lock.json
 M package.json
 M src/main/gmail.cjs
 M src/main/imap.cjs
 M src/main/inbox-cache.cjs
 M src/main/main.cjs
 M src/main/preload.cjs
 M src/renderer/style.css
 M src/renderer/thread.jsx
 M src/renderer/ui.jsx
 M tests/background.test.cjs
 M tests/imap.test.cjs
 M tests/integration.test.cjs
 M tests/mac-launch.cjs
```

## Commits

- `53c9e0d5cdfd` 2026-12-21 16:19 - Add Gmail Trash actions and sender and date filters

