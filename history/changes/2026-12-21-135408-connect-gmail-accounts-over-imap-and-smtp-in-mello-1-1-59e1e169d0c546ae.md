---
type: change
title: "Connect Gmail accounts over IMAP and SMTP in Mello 1.1"
date: "2026-12-21 13:54 +0900"
status: completed
tags: [history, change]
agent: codex
repository: 2026-12-20-ui-ux-062abd2e
git_branch: main
git_head: 23775d472cd7f5b3e932f7a09679be40bf21a073
record_id: chg-2026-12-21-135408-connect-gmail-accounts-over-imap-and-smtp-in-mello-1-1-59e1e169d0c546ae
commits: 0453ecf81261
---
# Change - Connect Gmail accounts over IMAP and SMTP in Mello 1.1

Date: 2026-12-21 13:54 +0900
Agent: codex
Status: completed
Repository: 2026-12-20-ui-ux-062abd2e
Git Branch: main
Git Head: 23775d472cd7f5b3e932f7a09679be40bf21a073
Record Id: chg-2026-12-21-135408-connect-gmail-accounts-over-imap-and-smtp-in-mello-1-1-59e1e169d0c546ae
Commits: 0453ecf81261

## Why

Allow personal Gmail accounts to work without Google Cloud registration.

## How

Use app passwords with TLS for Gmail IMAP and SMTP, persist credentials in the encrypted account store, retain OAuth per account, and route conversations, attachments, flags, and Gmail labels by account.

## Files

- src/main/imap.cjs
- src/main/main.cjs
- src/renderer/ui.jsx
- tests/imap.test.cjs

## Validation

- Local protocol fixtures exercised Gmail extensions, large IDs, Korean MIME text, labels, flags, and SMTP replies. Browser integration and OAuth regression tests passed. GitHub Actions run 50731292469 verified both Mac packages, the IMAP form, and restart on macOS 15 arm64. Published v1.1.0 from 6880429656dd and verified all four release asset digests.

## Risks / Follow-Ups

A Google app password requires eligible two-step verification. Live accounts require user sign-in.

## Git Status Snapshot

```text
M .github/workflows/mac-release.yml
 M README.md
 M docs/development.md
 M docs/setup.md
 M package-lock.json
 M package.json
 M src/main/main.cjs
 M src/renderer/style.css
 M src/renderer/ui.jsx
 M tests/integration.test.cjs
 M tests/mac-launch.cjs
?? src/main/imap.cjs
?? tests/imap.test.cjs
```

## Commits

- `0453ecf81261` 2026-12-21 13:54 - Add Gmail IMAP and SMTP with encrypted app password setup

