---
type: change
title: "Load external images and complete compose and search before 2.0"
date: "2026-12-25 12:16 +0900"
status: completed
tags: [history, change]
agent: claude
scope: "Mello 1.9.0"
repository: 2026-12-20-ui-ux-062abd2e
git_branch: main
git_head: 317d5916bad4961d35679882335ba49a94fea7cb
record_id: chg-2026-12-25-121654-load-external-images-and-complete-compose-and-search-before-2-0-541f2c6ef6a7439d
commits: 5f53d649f9d9
---
# Change - Load external images and complete compose and search before 2.0

Date: 2026-12-25 12:16 +0900
Agent: claude
Status: completed
Scope: Mello 1.9.0
Repository: 2026-12-20-ui-ux-062abd2e
Git Branch: main
Git Head: 317d5916bad4961d35679882335ba49a94fea7cb
Record Id: chg-2026-12-25-121654-load-external-images-and-complete-compose-and-search-before-2-0-541f2c6ef6a7439d
Commits: 5f53d649f9d9

## Why

사용자가 외부 이미지 자동 표시를 요청했고, v2.0 전 점검에서 파일 첨부, 전달, Gmail 전체 검색, 본문 삽입 이미지, 창이 열려 있을 때의 알림이 없는 것을 확인했다. 1.8.3까지의 외부 이미지 차단 방침은 기본값에서 자동 표시로 바뀐다.

## How

이미지는 HTTPS로만 불러오고 쿠키와 리퍼러를 제거하며 1~2픽셀로 선언된 이미지는 제외한다. 설정에서 끌 수 있다. cid 이미지는 Gmail에서 받아 바이트로 형식을 확인한다. 첨부 경로는 메인 프로세스가 ID로 관리하고 첨부가 있는 OAuth 발송은 미디어 업로드를 쓴다. 검색과 라벨 보기는 Gmail에 질의한다. 보관 실행 취소, 일괄 읽음과 보관, 원문 포함, 한국어 메뉴, Dock 배지를 추가했다. 동기화 중 변경이 되돌아가는 문제와 빈 초안이 쌓이는 문제를 고쳤다. domutils를 4.1.2로 고정해 npm audit 경고를 없앴다. 테스트와 패키지 서명을 병렬로 실행한다.

## Files

- README.md
- docs/development.md
- docs/setup.md
- package-lock.json
- package.json
- scripts/build.cjs
- scripts/pack.sh
- src/main/gmail.cjs
- src/main/imap.cjs
- src/main/main.cjs
- src/main/message-text.cjs
- src/main/preload.cjs
- src/renderer/message-body.jsx
- src/renderer/style.css
- src/renderer/thread.jsx
- src/renderer/ui.jsx
- tests/imap.test.cjs
- tests/integration.test.cjs
- scripts/test.cjs
- src/main/images.cjs
- src/main/mail-query.cjs
- src/main/menu.cjs
- src/main/outgoing.cjs
- src/renderer/compose.jsx
- tests/outgoing.test.cjs
- tests/reader.test.cjs

## Validation

- npm test의 8개 묶음 통과, 새 읽기 화면 테스트 6회 반복 통과. Linux용 Electron 45.8.2 헤드리스에서 IPC, 메뉴, 이미지 요청 헤더, 첨부 전달, 검색을 모의 Gmail로 확인. 두 ZIP의 무결성과 포함 파일 확인. npm audit 0건.

## Risks / Follow-Ups

실제 Mac과 실제 Gmail 계정에서는 확인하지 않았다. 일반 크기 이미지로 위장한 추적은 막지 못하고, http만 지원하는 이미지 서버는 표시되지 않는다. 첨부 초안은 파일 경로만 저장하므로 원본을 옮기면 다시 첨부해야 한다.

## Git Status Snapshot

```text
M README.md
 M docs/development.md
 M docs/setup.md
 M history/CONTEXT.md
 M package-lock.json
 M package.json
 M scripts/build.cjs
 M scripts/pack.sh
 M src/main/gmail.cjs
 M src/main/imap.cjs
 M src/main/main.cjs
 M src/main/message-text.cjs
 M src/main/preload.cjs
 M src/renderer/message-body.jsx
 M src/renderer/style.css
 M src/renderer/thread.jsx
 M src/renderer/ui.jsx
 M tests/imap.test.cjs
 M tests/integration.test.cjs
?? scripts/test.cjs
?? src/main/images.cjs
?? src/main/mail-query.cjs
?? src/main/menu.cjs
?? src/main/outgoing.cjs
?? src/renderer/compose.jsx
?? tests/outgoing.test.cjs
?? tests/reader.test.cjs
```

## Commits

- `5f53d649f9d9` 2026-12-25 12:16 - Load external images and add attachments, forwarding and Gmail search

