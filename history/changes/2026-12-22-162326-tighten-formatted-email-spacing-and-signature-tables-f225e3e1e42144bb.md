---
type: change
title: "Tighten formatted email spacing and signature tables"
date: "2026-12-22 16:23 +0900"
status: completed
tags: [history, change]
agent: codex
repository: 2026-12-20-ui-ux-062abd2e
git_branch: main
git_head: c52f72564fb5ab50200a80756718da6f6f4ecf60
record_id: chg-2026-12-22-162326-tighten-formatted-email-spacing-and-signature-tables-f225e3e1e42144bb
commits: 8b272e6d536d
---
# Change - Tighten formatted email spacing and signature tables

Date: 2026-12-22 16:23 +0900
Agent: codex
Status: completed
Repository: 2026-12-20-ui-ux-062abd2e
Git Branch: main
Git Head: c52f72564fb5ab50200a80756718da6f6f4ecf60
Record Id: chg-2026-12-22-162326-tighten-formatted-email-spacing-and-signature-tables-f225e3e1e42144bb
Commits: 8b272e6d536d

## Why

Reduce large blank gaps and file-name clutter in the formatted mail reader.

## How

Compact blank HTML blocks and repeated breaks, suppress decorative image placeholders and their empty links, and render headerless signature tables as compact layout.

## Files

- src/renderer/message-body.jsx
- src/renderer/style.css
- tests/integration.test.cjs

## Validation

- npm test passed. Local before-and-after rendering preserved the same text paragraphs and forwarded text, reduced the largest tested paragraph gap from 94 to 11 CSS pixels, and removed six filename placeholders. Production dependency audit found no vulnerabilities.

## Risks / Follow-Ups

Only the attached-message reproduction was available because the linked Mac runner rejected its symlinked writable root before opening a window.

## Git Status Snapshot

```text
M README.md
 M docs/setup.md
 M package-lock.json
 M package.json
 M src/renderer/message-body.jsx
 M src/renderer/style.css
 M tests/integration.test.cjs
```

## Commits

- `8b272e6d536d` 2026-12-22 16:23 - Reduce blank spacing and clean up formatted signatures

