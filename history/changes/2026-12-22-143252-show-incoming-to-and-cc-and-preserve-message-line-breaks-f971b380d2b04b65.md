---
type: change
title: "Show incoming To and Cc and preserve message line breaks"
date: "2026-12-22 14:32 +0900"
status: completed
tags: [history, change]
agent: codex
repository: 2026-12-20-ui-ux-062abd2e
git_branch: main
git_head: 314ed2c0dbec63a1843a03f62d687045e7da490d
record_id: chg-2026-12-22-143252-show-incoming-to-and-cc-and-preserve-message-line-breaks-f971b380d2b04b65
commits: 9232ad3ac74e
---
# Change - Show incoming To and Cc and preserve message line breaks

Date: 2026-12-22 14:32 +0900
Agent: codex
Status: completed
Repository: 2026-12-20-ui-ux-062abd2e
Git Branch: main
Git Head: 314ed2c0dbec63a1843a03f62d687045e7da490d
Record Id: chg-2026-12-22-143252-show-incoming-to-and-cc-and-preserve-message-line-breaks-f971b380d2b04b65
Commits: 9232ad3ac74e

## Why

Expose the recipients of received mail and retain line breaks lost in conversion.

## How

Read both headers in Gmail and IMAP, display expandable recipient lines, use fresh thread content for old cache entries, and share HTML-to-text layout rules between transports.

## Files

- src/main/message-text.cjs
- src/main/gmail.cjs
- src/main/imap.cjs
- src/renderer/thread.jsx
- src/renderer/ui.jsx

## Validation

- npm test passed with OAuth, IMAP and browser fixtures covering To, Cc, CRLF, paragraphs, HTML breaks, tables and a stale selected inbox row.

## Risks / Follow-Ups

Previously cached content may need an online thread fetch or inbox sync.

## Git Status Snapshot

```text
M README.md
 M docs/setup.md
 M package-lock.json
 M package.json
 M src/main/gmail.cjs
 M src/main/imap.cjs
 M src/renderer/style.css
 M src/renderer/thread.jsx
 M src/renderer/ui.jsx
 M tests/imap.test.cjs
 M tests/integration.test.cjs
 M tests/mac-launch.cjs
?? src/main/message-text.cjs
```

## Commits

- `9232ad3ac74e` 2026-12-22 14:32 - Show received To and Cc and preserve mail line breaks

