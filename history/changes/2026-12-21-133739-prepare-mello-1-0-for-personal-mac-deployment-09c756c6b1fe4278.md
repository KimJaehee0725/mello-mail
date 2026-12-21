---
type: change
title: "Prepare Mello 1.0 for personal Mac deployment"
date: "2026-12-21 13:37 +0900"
status: completed
tags: [history, change]
agent: codex
repository: 2026-12-20-ui-ux-062abd2e
git_branch: main
git_head: 404b2dc8520eb4f4047c8aa9f712fad1aecde132
record_id: chg-2026-12-21-133739-prepare-mello-1-0-for-personal-mac-deployment-09c756c6b1fe4278
commits: "5785fbb135c3, ac89bd676f04"
---
# Change - Prepare Mello 1.0 for personal Mac deployment

Date: 2026-12-21 13:37 +0900
Agent: codex
Status: completed
Repository: 2026-12-20-ui-ux-062abd2e
Git Branch: main
Git Head: 404b2dc8520eb4f4047c8aa9f712fad1aecde132
Record Id: chg-2026-12-21-133739-prepare-mello-1-0-for-personal-mac-deployment-09c756c6b1fe4278
Commits: 5785fbb135c3, ac89bd676f04

## Why

Allow the owner to register a personal Google desktop client on the Mac and connect two Gmail accounts without rebuilding.

## How

Open setup on first launch, add Google Console links and client replacement, use atomic encrypted updates and a single app instance, and add a native Mac packaging and smoke test workflow.

## Files

- src/main/main.cjs
- src/renderer/ui.jsx
- scripts/native-mac.sh
- .github/workflows/mac-release.yml

## Validation

- Local OAuth, demo, account connection and mocked integration tests passed. GitHub Actions run 50729596684 verified both extracted ad hoc signatures and launched the arm64 package on macOS 15. A mock desktop client persisted across restart and the five-message conversation rendered. Published v1.0.0 from 699c959abc9b. All four GitHub asset digests match the native build.

## Risks / Follow-Ups

Ad hoc signing only. Personal Gmail and ChatGPT authorization require the owner.

## Git Status Snapshot

```text
M src/main/gmail.cjs
 M src/main/google-client.cjs
 M src/main/main.cjs
 M src/main/preload.cjs
 M src/renderer/style.css
 M src/renderer/ui.jsx
 M tests/integration.test.cjs
?? .github/
?? scripts/native-mac.sh
?? tests/mac-launch.cjs
```

## Commits

- `5785fbb135c3` 2026-12-21 13:37 - Enable personal Gmail setup and test signed Mac bundles on macOS
- `ac89bd676f04` 2026-12-21 13:39 - Resolve macOS temporary directory symlinks and document personal setup

