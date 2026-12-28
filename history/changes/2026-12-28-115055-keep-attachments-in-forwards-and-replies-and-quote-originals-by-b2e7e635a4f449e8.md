---
type: change
title: "Keep attachments in forwards and replies and quote originals by default"
date: "2026-12-28 11:50 +0900"
status: completed
tags: [history, change]
agent: codex
repository: 2026-12-20-ui-ux-062abd2e
git_branch: main
git_head: c72af8fbdafbc7427f07e85a12275c2e013cbe31
record_id: chg-2026-12-28-115055-keep-attachments-in-forwards-and-replies-and-quote-originals-by-b2e7e635a4f449e8
commits: b53635f25bfa
---
# Change - Keep attachments in forwards and replies and quote originals by default

Date: 2026-12-28 11:50 +0900
Agent: codex
Status: completed
Repository: 2026-12-20-ui-ux-062abd2e
Git Branch: main
Git Head: c72af8fbdafbc7427f07e85a12275c2e013cbe31
Record Id: chg-2026-12-28-115055-keep-attachments-in-forwards-and-replies-and-quote-originals-by-b2e7e635a4f449e8
Commits: b53635f25bfa

## Why

The owner reported attachments missing from forwards and replies to other people, and asked for the original to be included by default.

## How

List Gmail files that arrive without an attachment ID, including small inline files, attached messages and unnamed attachments. Replies quote the original layout with its embedded images. Original files follow automatically when a recipient did not receive the original, and a button overrides this. Refresh stale cached rows before sending. Stop sending when an original file comes back empty.

## Files

-

## Validation

- Reproduced the dropped Gmail files before the fix. All 8 suites passed with new regression tests. Both 2.0.1 archives passed checksum and content checks.

## Risks / Follow-Ups

Not checked with real Gmail accounts or on a Mac. The owner's specific failing message is unknown. Quoting is no longer remembered per choice.

## Git Status Snapshot

```text
M README.md
 M history/CONTEXT.md
 M package-lock.json
 M package.json
 M src/main/gmail.cjs
 M src/main/imap.cjs
 M src/main/outgoing.cjs
 M src/renderer/compose.jsx
 M src/renderer/style.css
 M src/renderer/thread.jsx
 M src/renderer/ui.jsx
 M tests/imap.test.cjs
 M tests/integration.test.cjs
 M tests/outgoing.test.cjs
 M tests/reader.test.cjs
?? src/main/mime-section.cjs
```

## Commits

- `b53635f25bfa` 2026-12-28 11:50 - Keep attachments in forwards and replies and quote originals by default

