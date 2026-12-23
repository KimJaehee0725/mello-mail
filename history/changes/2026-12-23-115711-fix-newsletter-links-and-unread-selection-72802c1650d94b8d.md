---
type: change
title: "Fix newsletter links and unread selection"
date: "2026-12-23 11:57 +0900"
status: completed
tags: [history, change]
agent: codex
scope: "Mello 1.8.2"
repository: 2026-12-20-ui-ux-062abd2e
git_branch: main
git_head: 332d3fd75601a4f077c6201343d899b9eb4e5f05
record_id: chg-2026-12-23-115711-fix-newsletter-links-and-unread-selection-72802c1650d94b8d
commits: 9fd165c1a42c
---
# Change - Fix newsletter links and unread selection

Date: 2026-12-23 11:57 +0900
Agent: codex
Status: completed
Scope: Mello 1.8.2
Repository: 2026-12-20-ui-ux-062abd2e
Git Branch: main
Git Head: 332d3fd75601a4f077c6201343d899b9eb4e5f05
Record Id: chg-2026-12-23-115711-fix-newsletter-links-and-unread-selection-72802c1650d94b8d
Commits: 9fd165c1a42c

## Why

뉴스레터의 미리보기용 공백과 긴 주소가 본문을 밀어냈고, 안 읽음 필터가 선택한 메일에 대한 읽음 요청을 건너뛰었다.

## How

서식과 텍스트 보기에서 반복된 보이지 않는 공백을 제거하고 이름이 있는 HTTP(S) 링크를 표시한다. 읽음 요청이 성공하면 기존 보기를 유지하면서 안 읽음 목록에서 제외하고, 동시에 진행된 동기화에도 상태를 유지한다. 대화에서는 선택한 메일부터 보여 준다.

## Files

- src/main/mail-content.cjs
- src/main/message-text.cjs
- src/main/main.cjs
- src/renderer/message-body.jsx
- src/renderer/thread.jsx
- src/renderer/ui.jsx
- tests/integration.test.cjs
- package.json
- package-lock.json

## Validation

- npm test와 git diff --check 통과. 합성 메일로 링크 목적지, 원격 자동 요청 없음, 읽음 실패 후 재시도, 동기화 중 상태 보존을 확인했다. Apple Silicon과 Intel ZIP을 Linux에서 빌드하고 SHA-256을 확인했다.

## Risks / Follow-Ups

사용자 맥과 실제 Gmail에서 실행 검증은 하지 않았다. 프로덕션 감사에서 기존 html-to-text 의존성 경고가 남아 있다. 설치 파일은 Apple 공증을 받지 않았다.

## Git Status Snapshot

```text
M package-lock.json
 M package.json
 M src/main/main.cjs
 M src/main/message-text.cjs
 M src/renderer/message-body.jsx
 M src/renderer/thread.jsx
 M src/renderer/ui.jsx
 M tests/integration.test.cjs
?? src/main/mail-content.cjs
```

## Commits

- `9fd165c1a42c` 2026-12-23 11:57 - Fix newsletter links and unread selection

