---
type: change
title: "Recover interrupted Google logins and support separate desktop clients"
date: "2026-12-21 14:16 +0900"
status: completed
tags: [history, change]
agent: codex
repository: 2026-12-20-ui-ux-062abd2e
git_branch: main
git_head: d56abd09cb7d3a7e5c99934dc3cbefa14d5579f6
record_id: chg-2026-12-21-141636-recover-interrupted-google-logins-and-support-separate-desktop-c-6c8349b025d14cb2
commits: e20cdcd7e9d2
---
# Change - Recover interrupted Google logins and support separate desktop clients

Date: 2026-12-21 14:16 +0900
Agent: codex
Status: completed
Repository: 2026-12-20-ui-ux-062abd2e
Git Branch: main
Git Head: d56abd09cb7d3a7e5c99934dc3cbefa14d5579f6
Record Id: chg-2026-12-21-141636-recover-interrupted-google-logins-and-support-separate-desktop-c-6c8349b025d14cb2
Commits: e20cdcd7e9d2

## Why

Closing the Google browser tab left account setup waiting. Separate school accounts can require separate OAuth registrations.

## How

Support cancellation and reopening, register a second client by JSON or desktop client fields, and use saved account credentials for reauthorization.

## Files

- src/main/gmail.cjs
- src/main/main.cjs
- src/renderer/ui.jsx
- tests/mac-launch.cjs

## Validation

- Local OAuth cancellation, loopback IMAP and SMTP, UI and two-account tests passed.

## Risks / Follow-Ups

A closed external browser tab cannot notify Mello directly. School policies still control access.

## Git Status Snapshot

```text
M README.md
 M docs/setup.md
 M package-lock.json
 M package.json
 M src/main/gmail.cjs
 M src/main/main.cjs
 M src/main/preload.cjs
 M src/renderer/style.css
 M src/renderer/ui.jsx
 M tests/mac-launch.cjs
 M tests/oauth.test.cjs
```

## Commits

- `e20cdcd7e9d2` 2026-12-21 14:16 - Recover interrupted Google logins and keep OAuth registrations per account


## Release verification

macOS run 50733975835 passed with mocked account flows for cancellation, reopening, separate registrations, and original client reauthorization. Both ZIPs and all four GitHub asset digests were verified for v1.1.1.
