---
type: change
title: "Discover Codex models and configure reasoning effort per task"
date: "2026-12-22 13:32 +0900"
status: completed
tags: [history, change]
agent: codex
repository: 2026-12-20-ui-ux-062abd2e
git_branch: main
git_head: 26cf1bb6a4a79d7e37d34976ebfc8543734dab76
record_id: chg-2026-12-22-133159-discover-codex-models-and-configure-reasoning-effort-per-task-66be478003f6468e
commits: d14b07f257aa
---
# Change - Discover Codex models and configure reasoning effort per task

Date: 2026-12-22 13:32 +0900
Agent: codex
Status: completed
Repository: 2026-12-20-ui-ux-062abd2e
Git Branch: main
Git Head: 26cf1bb6a4a79d7e37d34976ebfc8543734dab76
Record Id: chg-2026-12-22-133159-discover-codex-models-and-configure-reasoning-effort-per-task-66be478003f6468e
Commits: d14b07f257aa

## Why

Reflect the connected ChatGPT session and expose the reasoning options each model supports.

## How

Query account/read and paginated model/list over the bundled Codex stdio protocol. Show text models and per-model effort options. Store separate overrides for replies and labels and pass the effective effort to Codex exec.

## Files

- src/main/model-catalog.cjs
- src/main/ai.cjs
- src/renderer/ui.jsx

## Validation

- npm test passed, including account-specific catalog fixtures, paginated responses, signed-out/error handling, model switch, and independent effort settings.

## Risks / Follow-Ups

Codex can fall back to its own catalog. Inference access is confirmed by the service at request time. Signed-in behavior was tested with fixtures.

## Git Status Snapshot

```text
M README.md
 M docs/setup.md
 M package-lock.json
 M package.json
 M src/main/ai.cjs
 D src/main/models.cjs
 M src/main/preload.cjs
 M src/renderer/style.css
 M src/renderer/ui.jsx
 M tests/integration.test.cjs
 M tests/mac-launch.cjs
?? src/main/model-catalog.cjs
?? tests/model-catalog.test.cjs
```

## Commits

- `d14b07f257aa` 2026-12-22 13:32 - Load Codex models and reasoning effort from the connected session

