---
type: change
title: "Add per-account signatures and a default sender"
date: "2026-12-21 14:39 +0900"
status: completed
tags: [history, change]
agent: codex
repository: 2026-12-20-ui-ux-062abd2e
git_branch: main
git_head: 361f95105044c59337c584e80c7c37e801fc61a5
record_id: chg-2026-12-21-143935-add-per-account-signatures-and-a-default-sender-16214f189a484ac1
commits: 51bd19a9d8bc
---
# Change - Add per-account signatures and a default sender

Date: 2026-12-21 14:39 +0900
Agent: codex
Status: completed
Repository: 2026-12-20-ui-ux-062abd2e
Git Branch: main
Git Head: 361f95105044c59337c584e80c7c37e801fc61a5
Record Id: chg-2026-12-21-143935-add-per-account-signatures-and-a-default-sender-16214f189a484ac1
Commits: 51bd19a9d8bc

## Why

Keep the two sending identities separate and reduce repetitive editing.

## How

Store rich signatures and a preferred sender locally. Snapshot the signature in each draft and use the receiving account for replies.

## Files

- src/renderer/ui.jsx
- src/main/main.cjs
- tests/integration.test.cjs

## Validation

- Local npm tests passed including two-account switching, persistence, draft preservation and HTML and plain text delivery. npm audit reported zero vulnerabilities.

## Risks / Follow-Ups

Mock accounts only. Native packaging and launch checks run separately.

## Git Status Snapshot

```text
M README.md
 M docs/setup.md
 M package-lock.json
 M package.json
 M src/main/ai.cjs
 M src/main/main.cjs
 M src/renderer/style.css
 M src/renderer/ui.jsx
 M tests/integration.test.cjs
 M tests/mac-launch.cjs
```

## Commits

- `51bd19a9d8bc` 2026-12-21 14:39 - Add rich signatures per account and choose the default sender

