---
type: change
title: "Record Mello 2.2.0 release verification"
date: "2026-12-28 17:53 +0900"
status: completed
tags: [history, change]
agent: codex
repository: 2026-12-20-ui-ux-062abd2e
git_branch: main
git_head: ae0d1d468b6cd7d9ef71e2c2129a523ca7472836
record_id: chg-2026-12-28-175354-record-mello-2-2-0-release-verification-b8b338be8b5346ee
commits: c0f3886cbdb0
---
# Change - Record Mello 2.2.0 release verification

Date: 2026-12-28 17:53 +0900
Agent: codex
Status: completed
Repository: 2026-12-20-ui-ux-062abd2e
Git Branch: main
Git Head: ae0d1d468b6cd7d9ef71e2c2129a523ca7472836
Record Id: chg-2026-12-28-175354-record-mello-2-2-0-release-verification-b8b338be8b5346ee
Commits: c0f3886cbdb0

## Why

Keep the evidence for the published build.

## How

Published v2.2.0 as Latest at ae0d1d4 from macOS workflow run 52260186322.

## Files

- history/CONTEXT.md

## Validation

- Native launch test passed, including image copy. All four asset digests matched. Both archives have version 2.2.0, the App Nap key and no client file.

## Risks / Follow-Ups

Notifications failed on the build server with an ad hoc signature. Real Gmail accounts were not tested.

## Git Status Snapshot

```text
M history/CONTEXT.md
```

## Commits

- `c0f3886cbdb0` 2026-12-28 17:53 - Record Mello 2.2.0 release verification

