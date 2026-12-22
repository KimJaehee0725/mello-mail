---
type: change
title: "Add signature links and per-task AI models"
date: "2026-12-22 11:33 +0900"
status: completed
tags: [history, change]
agent: codex
repository: 2026-12-20-ui-ux-062abd2e
git_branch: main
git_head: b51d330376db4261bfd669f10c52f7637db845d9
record_id: chg-2026-12-22-113338-add-signature-links-and-per-task-ai-models-426d5178ad604bf4
commits: 518dd8271c89
---
# Change - Add signature links and per-task AI models

Date: 2026-12-22 11:33 +0900
Agent: codex
Status: completed
Repository: 2026-12-20-ui-ux-062abd2e
Git Branch: main
Git Head: b51d330376db4261bfd669f10c52f7637db845d9
Record Id: chg-2026-12-22-113338-add-signature-links-and-per-task-ai-models-426d5178ad604bf4
Commits: 518dd8271c89

## Why

Link to sites from account signatures and tune model choice separately for reply drafts and automatic labels.

## How

Insert validated web links in the rich signature editor and resolve task-specific model preferences before invoking Codex.

## Files

- src/renderer/ui.jsx
- src/main/ai.cjs
- tests/integration.test.cjs

## Validation

- Integration fixtures verified signature editing and send HTML, unsafe scheme rejection, separate preferences, and model resolution.

## Risks / Follow-Ups

Model access depends on the active ChatGPT subscription.

## Git Status Snapshot

```text
M docs/setup.md
 M src/main/ai.cjs
 M src/main/main.cjs
 M src/renderer/style.css
 M src/renderer/ui.jsx
 M tests/integration.test.cjs
 M tests/mac-launch.cjs
```

## Commits

- `518dd8271c89` 2026-12-22 11:33 - Add signature links and separate reply and inbox models

