---
type: change
title: "Suppress decorative image labels in formatted email"
date: "2026-12-23 13:49 +0900"
status: completed
tags: [history, change]
agent: codex
scope: "Mello 1.8.3"
repository: 2026-12-20-ui-ux-062abd2e
git_branch: main
git_head: 8875aacf91ff00ff8ae15faba2d9d6cd1ffbdcc2
record_id: chg-2026-12-23-134912-suppress-decorative-image-labels-in-formatted-email-f5087b93f7eb439b
commits: a1780c0f7acd
---
# Change - Suppress decorative image labels in formatted email

Date: 2026-12-23 13:49 +0900
Agent: codex
Status: completed
Scope: Mello 1.8.3
Repository: 2026-12-20-ui-ux-062abd2e
Git Branch: main
Git Head: 8875aacf91ff00ff8ae15faba2d9d6cd1ffbdcc2
Record Id: chg-2026-12-23-134912-suppress-decorative-image-labels-in-formatted-email-f5087b93f7eb439b
Commits: a1780c0f7acd

## Why

서식 보기에서 프로필 이름과 반응 아이콘 및 화살표의 대체 문구가 읽는 흐름을 끊고, 이미지가 차지하던 셀이 불필요한 여백을 만들었다.

## How

가까운 문구와 동일한 링크를 비교하고, 반응 수나 동작 링크 맥락을 확인해 장식 이미지의 대체 문구를 숨긴다. 고유한 링크 이름과 데이터 표의 설명을 유지하고 레이아웃 표에서 빈 셀을 정리한다. 외부 이미지는 자동으로 요청하지 않는다.

## Files

- src/renderer/message-body.jsx
- tests/integration.test.cjs
- package.json
- package-lock.json

## Validation

- npm test와 git diff --check 통과. 합성 메일로 중복 이름, 반응 수, 화살표, 독립적인 이미지 링크, 데이터 표의 이미지 설명, 외부 요청 차단을 검증했다.

## Risks / Follow-Ups

주변의 이름과 링크를 확인할 수 없는 메일에서는 설명을 유지한다. 실제 Gmail과 macOS에서 실행 검증하지 않았다.

## Git Status Snapshot

```text
M package-lock.json
 M package.json
 M src/renderer/message-body.jsx
 M tests/integration.test.cjs
```

## Commits

- `a1780c0f7acd` 2026-12-23 13:49 - Suppress decorative image labels in formatted email

