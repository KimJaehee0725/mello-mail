---
type: change
title: "Add named recipients, Cc and Bcc, and mail preferences"
date: "2026-12-22 11:30 +0900"
status: completed
tags: [history, change]
agent: codex
repository: 2026-12-20-ui-ux-062abd2e
git_branch: main
git_head: e6a2dc69747d87f0eac2cadfd4a610883c68f9cc
record_id: chg-2026-12-22-113021-add-named-recipients-cc-and-bcc-and-mail-preferences-96fa663ac84e4231
commits: 45ae4fa4ddd4
---
# Change - Add named recipients, Cc and Bcc, and mail preferences

Date: 2026-12-22 11:30 +0900
Agent: codex
Status: completed
Repository: 2026-12-20-ui-ux-062abd2e
Git Branch: main
Git Head: e6a2dc69747d87f0eac2cadfd4a610883c68f9cc
Record Id: chg-2026-12-22-113021-add-named-recipients-cc-and-bcc-and-mail-preferences-96fa663ac84e4231
Commits: 45ae4fa4ddd4

## Why

Support multi-recipient mail, model selection and a preferred download folder. Fix literal link markup in plain-text messages.

## How

Share recipient parsing and validation with both send transports, persist the model and folder in preferences, and render sanitized anchor text and links in the message viewer.

## Files

- src/main/recipients.cjs
- src/main/ai.cjs
- src/renderer/ui.jsx
- src/renderer/thread.jsx

## Validation

- npm test passed. SMTP envelope includes Bcc without a Bcc header, Gmail submits Bcc in raw MIME, and browser fixtures verify names, copied recipients, preferences and safe link labels.

## Risks / Follow-Ups

Model availability depends on the ChatGPT subscription. Send tests used fixtures.

## Git Status Snapshot

```text
M README.md
 M docs/setup.md
 M package-lock.json
 M package.json
 M src/main/ai.cjs
 M src/main/gmail.cjs
 M src/main/imap.cjs
 M src/main/main.cjs
 M src/main/preload.cjs
 M src/renderer/style.css
 M src/renderer/thread.jsx
 M src/renderer/ui.jsx
 M tests/desktop.test.cjs
 M tests/imap.test.cjs
 M tests/integration.test.cjs
 M tests/mac-launch.cjs
?? src/main/models.cjs
?? src/main/recipients.cjs
```

## Commits

- `45ae4fa4ddd4` 2026-12-22 11:30 - Add multiple recipients and mail settings and render embedded links

