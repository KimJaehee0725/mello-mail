---
type: change
title: "Reply to all and show formatted multipart message bodies"
date: "2026-12-22 15:22 +0900"
status: completed
tags: [history, change]
agent: codex
repository: 2026-12-20-ui-ux-062abd2e
git_branch: main
git_head: 0401d0247961c14c64fc92a7c41ab224679d0d69
record_id: chg-2026-12-22-152250-reply-to-all-and-show-formatted-multipart-message-bodies-eb190ef8c4684932
commits: 6e83df30c757
---
# Change - Reply to all and show formatted multipart message bodies

Date: 2026-12-22 15:22 +0900
Agent: codex
Status: completed
Repository: 2026-12-20-ui-ux-062abd2e
Git Branch: main
Git Head: 0401d0247961c14c64fc92a7c41ab224679d0d69
Record Id: chg-2026-12-22-152250-reply-to-all-and-show-formatted-multipart-message-bodies-eb190ef8c4684932
Commits: 6e83df30c757

## Why

Support replying to the original delivery group and preserve paragraph and forwarded-header structure when plain-text alternatives lose it.

## How

Prefer the highest-fidelity readable MIME alternative in both transports. Show bold names in To and Cc, and create an editable reply-all draft from the outer message headers with connected accounts and duplicates removed.

## Files

- src/main/gmail.cjs
- src/main/imap.cjs
- src/main/recipients.cjs
- src/renderer/ui.jsx

## Validation

- npm test passed. Local verification confirmed paragraph breaks, separate forwarded headers and removal of visible template tags on the reported multipart case. Committed tests use synthetic messages.

## Risks / Follow-Ups

An older cached body may need an online sync or thread fetch. Reply all uses delivery headers.

## Git Status Snapshot

```text
M README.md
 M docs/setup.md
 M package-lock.json
 M package.json
 M src/main/gmail.cjs
 M src/main/imap.cjs
 M src/main/recipients.cjs
 M src/renderer/style.css
 M src/renderer/thread.jsx
 M src/renderer/ui.jsx
 M tests/imap.test.cjs
 M tests/integration.test.cjs
 M tests/mac-launch.cjs
```

## Commits

- `6e83df30c757` 2026-12-22 15:22 - Add reply all and preserve multipart message layout

