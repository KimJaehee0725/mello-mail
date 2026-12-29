---
type: change
title: "Record Mello 2.3.0 release verification"
date: "2026-12-29 19:51 +0900"
status: completed
tags: [history, change]
agent: codex
repository: 2026-12-20-ui-ux-062abd2e
git_branch: main
git_head: c6a5d1fcf1cbe1bcf0d0d490689c471800553d3c
record_id: chg-2026-12-29-195151-record-mello-2-3-0-release-verification-3aee3e3250014ac5
commits: e0e5f7681485
---
# Change - Record Mello 2.3.0 release verification

Date: 2026-12-29 19:51 +0900
Agent: codex
Status: completed
Repository: 2026-12-20-ui-ux-062abd2e
Git Branch: main
Git Head: c6a5d1fcf1cbe1bcf0d0d490689c471800553d3c
Record Id: chg-2026-12-29-195151-record-mello-2-3-0-release-verification-3aee3e3250014ac5
Commits: e0e5f7681485

## Why

Keep the evidence for the published build.

## How

Published v2.3.0 as Latest at c6a5d1f from macOS workflow run 52503225851.

## Files

- history/CONTEXT.md

## Validation

- Native launch test passed. All four asset digests matched. Both archives have version 2.3.0, the App Nap key and no client file.

## Risks / Follow-Ups

The native notification reported shown, unlike the 2.2.0 run, so the AppleScript fallback was not exercised. Electron may report shown without a visible banner. Real Gmail spam was not tested.

## Git Status Snapshot

```text
M history/CONTEXT.md
```

## Commits

- `e0e5f7681485` 2026-12-29 19:51 - Record Mello 2.3.0 release verification

