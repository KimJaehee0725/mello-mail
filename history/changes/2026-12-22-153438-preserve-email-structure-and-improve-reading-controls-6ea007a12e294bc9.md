---
type: change
title: "Preserve email structure and improve reading controls"
date: "2026-12-22 15:34 +0900"
status: completed
tags: [history, change]
agent: codex
repository: 2026-12-20-ui-ux-062abd2e
git_branch: main
git_head: d2d4965cdef7e19b0760bb3a96383ffd2d5c2fa3
record_id: chg-2026-12-22-153438-preserve-email-structure-and-improve-reading-controls-6ea007a12e294bc9
commits: b4298f7cfdd5
---
# Change - Preserve email structure and improve reading controls

Date: 2026-12-22 15:34 +0900
Agent: codex
Status: completed
Repository: 2026-12-20-ui-ux-062abd2e
Git Branch: main
Git Head: d2d4965cdef7e19b0760bb3a96383ffd2d5c2fa3
Record Id: chg-2026-12-22-153438-preserve-email-structure-and-improve-reading-controls-6ea007a12e294bc9
Commits: b4298f7cfdd5

## Why

Keep tables, lists, emphasis and quotes readable in received messages without allowing message-supplied styles or resource loads.

## How

Retain bounded HTML alongside plain text, map sanitized tags to a controlled reader, add text view, scrollable tables and saved text size, and fold recognized quotes.

## Files

- src/main/message-text.cjs
- src/main/gmail.cjs
- src/main/imap.cjs
- src/renderer/message-body.jsx
- src/renderer/ui.jsx

## Validation

- npm test passed, including rich layout, table scrolling, quote folding, font size, text fallback, and remote resource blocking. An attached message was also checked locally. Production dependency audit found no vulnerabilities.

## Risks / Follow-Ups

Rich content is bounded to 256 KiB. Older caches need an online sync or conversation reload. External media uses descriptions when supplied.

## Git Status Snapshot

```text
M README.md
 M docs/setup.md
 M package-lock.json
 M package.json
 M src/main/gmail.cjs
 M src/main/imap.cjs
 M src/main/message-text.cjs
 M src/renderer/style.css
 M src/renderer/thread.jsx
 M src/renderer/ui.jsx
 M tests/imap.test.cjs
 M tests/integration.test.cjs
 M tests/mac-launch.cjs
?? src/renderer/message-body.jsx
```

## Commits

- `b4298f7cfdd5` 2026-12-22 15:34 - Add formatted email reading and font size controls

