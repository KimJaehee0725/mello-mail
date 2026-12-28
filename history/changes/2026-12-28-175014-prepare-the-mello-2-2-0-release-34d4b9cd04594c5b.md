---
type: change
title: "Prepare the Mello 2.2.0 release"
date: "2026-12-28 17:50 +0900"
status: completed
tags: [history, change]
agent: codex
repository: 2026-12-20-ui-ux-062abd2e
git_branch: main
git_head: e4d6fe2fc40b823481d9cb6387e1a4095c1ee17e
record_id: chg-2026-12-28-175014-prepare-the-mello-2-2-0-release-34d4b9cd04594c5b
commits: 79fbe4ea8669
---
# Change - Prepare the Mello 2.2.0 release

Date: 2026-12-28 17:50 +0900
Agent: codex
Status: completed
Repository: 2026-12-20-ui-ux-062abd2e
Git Branch: main
Git Head: e4d6fe2fc40b823481d9cb6387e1a4095c1ee17e
Record Id: chg-2026-12-28-175014-prepare-the-mello-2-2-0-release-34d4b9cd04594c5b
Commits: 79fbe4ea8669

## Why

The owner asked to publish 2.2.0.

## How

Point download links to v2.2.0, apply the App Nap key in the native macOS build, and test image copy on macOS.

## Files

- scripts/native-mac.sh
- tests/mac-launch.cjs
- README.md
- docs/setup.md

## Validation

- The macOS workflow runs after this commit; results are recorded separately.

## Risks / Follow-Ups

-

## Git Status Snapshot

```text
M README.md
 M docs/setup.md
 M history/CONTEXT.md
 M scripts/native-mac.sh
 M tests/mac-launch.cjs
```

## Commits

- `79fbe4ea8669` 2026-12-28 17:50 - Prepare the Mello 2.2.0 release

