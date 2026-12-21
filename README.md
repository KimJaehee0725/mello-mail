# Mello 사용 안내

두 Gmail 계정의 메일을 한 창에서 보고 대화를 가로로 비교하는 개인용 Mac 앱입니다.

[Mac 앱과 HTML 체험판 다운로드](https://github.com/KimJaehee0725/mello-mail/releases/tag/v1.0.0-preview.1) · 비공개 저장소에 접근할 수 있는 GitHub 계정으로 로그인하세요.

## 먼저 둘러보기

[체험판](https://github.com/KimJaehee0725/mello-mail/releases/download/v1.0.0-preview.1/Mello.html)을 브라우저에서 열면 예시 메일을 바로 볼 수 있습니다. 이 파일 하나만 Mac으로 옮겨도 됩니다. 첫 번째 메일의 제목 오른쪽 확장 아이콘을 누르면 다섯 통의 대화 중 최대 세 통이 나란히 보입니다. 트랙패드로 좌우로 밀거나 ← → 키를 누르세요. 맨 위의 발신자와 날짜를 누르면 해당 메일로 이동합니다. 카드 안에서 위아래로 스크롤하면 긴 본문을 읽을 수 있습니다. 답장은 각 카드에서 시작합니다.

체험판의 메일, 첨부파일 표지, 초안은 가상 예시입니다. 보내기를 눌러도 실제 발송되지 않습니다. 브라우저 체험판의 연락처와 초안은 해당 브라우저 저장소에 남을 수 있으므로 예시 데이터만 입력하세요.

## Mac 설치

1. Apple 메뉴의 ‘이 Mac에 관하여’에서 칩을 확인하세요. Apple M 시리즈는 [arm64](https://github.com/KimJaehee0725/mello-mail/releases/download/v1.0.0-preview.1/Mello-arm64.zip), Intel은 [x64](https://github.com/KimJaehee0725/mello-mail/releases/download/v1.0.0-preview.1/Mello-x64.zip)입니다. 번들에 명시된 최소 버전은 macOS 13입니다.
2. ZIP을 풀어 Mello.app을 응용 프로그램으로 옮기고 실행하세요. 개인 테스트용 임시 서명 빌드이며 Apple Developer ID 서명과 공증은 받지 않았습니다. macOS가 실행을 차단할 수 있습니다. 시스템 보안 설정 전체를 해제하지 마세요. 실행이 안 되면 아래 소스 실행 방법을 이용할 수 있습니다.
3. 첫 화면은 체험 모드입니다. 왼쪽 아래 설정에서 실제 계정을 연결하세요. Gmail을 연결하면 예시 메일이 사라집니다.

## Google 연결

등록이 완료된 빌드는 첫 실행 때 **Google 계정으로 계속하기**를 누르고 기본 브라우저에서 승인하면 됩니다. 두 번째 계정은 설정에서 **Google 계정 추가**를 누르세요. 두 계정에 같은 앱 등록 정보를 사용합니다. 클라이언트 파일 선택은 로그인에 포함되지 않습니다.

현재 제공된 체험용 빌드에는 Google Cloud 등록 정보가 아직 없습니다. 이 상태에서는 실제 로그인이 비활성화됩니다.

### 개발자용 빌드 준비

1. [Google Cloud 콘솔](https://console.cloud.google.com/)에서 프로젝트를 만들거나 선택하고 [Gmail API](https://console.cloud.google.com/apis/library/gmail.googleapis.com)를 사용 설정합니다.
2. [Google Auth Platform](https://console.cloud.google.com/auth/overview)에서 앱 이름과 연락처를 입력합니다. 일반 Gmail 계정은 외부 사용자 유형으로 설정하고 테스트 사용자에 두 이메일을 추가합니다. 조직 계정은 관리자 정책에 따라 승인이 필요할 수 있습니다.
3. 데이터 액세스에서 `https://www.googleapis.com/auth/gmail.modify` 범위를 추가합니다. 메일 읽기, 발송, 읽음 표시, 보관 및 라벨 관리에 사용합니다.
4. 클라이언트 만들기에서 **데스크톱 앱**을 선택하고 JSON을 다운로드합니다. 이 파일은 공유하거나 저장소에 추가하지 마세요.
5. 빌드할 때 `MELLO_GOOGLE_CLIENT_FILE`에 저장소 밖에 있는 다운로드 파일 경로를 지정하고 `bash pack.sh`를 실행합니다. 데스크톱 앱 클라이언트 정보만 패키지에 포함합니다. 데스크톱 앱 내부 정보는 추출 가능하므로 웹 서버용 자격 증명이나 사용자 토큰을 포함하지 마세요. 기존 체험 빌드는 재설치 없이 설정의 개발자 설정에서 한 번만 가져와도 됩니다. 테스트 상태에서는 보통 7일 후 재인증이 필요합니다.

계정별로 폴더마다 최근 40통을 불러옵니다. 검색은 현재 불러온 목록을 대상으로 합니다. Gmail 대화는 같은 계정의 threadId로 별도 조회하므로 오래된 대화도 확인할 수 있습니다. 휴지통, 스팸, 미발송 초안은 제외합니다. 받은편지함에서 같은 대화의 메일이 여러 행으로 뜰 수 있습니다. 상단 별표·보관·읽음·라벨은 목록에서 선택한 한 통에 적용됩니다. 답장 대상은 답장 버튼을 누른 카드입니다. 수신 첨부파일 다운로드를 지원하며 본문은 원격 이미지를 불러오지 않고 텍스트로 보여 줍니다. 새 첨부파일 발송과 다중 수신자, Gmail 초안 동기화는 지원하지 않습니다.

## ChatGPT 구독 로그인

설정에서 **ChatGPT로 로그인**을 눌러 브라우저에서 구독 계정으로 인증합니다. Mac 패키지에 공식 Codex CLI 0.179.0이 포함되어 있습니다. 기존 Mac ChatGPT 앱의 세션과는 별도로 로그인하며 API 키를 요구하지 않습니다. Codex를 사용할 수 있는 요금제와 조직 권한이 필요하고 해당 사용 한도가 적용됩니다.

- 답장 창을 열면 발신자 이름과 제목, 본문 앞 8,000자까지 OpenAI에 보내 초안을 생성합니다. 작성 중 직접 입력한 내용과 저장된 초안은 자동으로 덮어쓰지 않습니다. 실제 전송은 보내기 후 확인을 거칩니다.
- Gmail 자동 분류는 기본적으로 꺼져 있습니다. 켜면 앱이 실행 중일 때 약 3분마다 최근 받은 메일을 확인합니다. Mello 라벨이 없는 메일의 제목과 본문 앞 600자를 최대 12통씩 OpenAI에 보내고 원래 Gmail 계정에 Mello/업무, 개인, 일정, 뉴스레터, 결제 중 하나를 붙입니다. 처음 켤 때 기존 메일도 분류합니다. 첨부파일은 모델에 보내지 않습니다.
- 주소록에서 “이지우 jiwoo@example.com을 디자인팀으로 저장하고 메모에 편집 담당이라고 적어 줘”처럼 입력하세요. Mac 받아쓰기도 사용할 수 있습니다. 로그인 상태에서는 요청과 일치하는 기존 연락처 정보가 OpenAI로 전송됩니다. 결과를 검토하고 저장하세요. 최근 발신자는 불러온 메일에서 자동으로 표시합니다. 직접 저장한 연락처는 두 계정이 공유하며 Google 주소록과 별도로 유지됩니다.
- Mac 앱은 Gmail 인증 정보, 별도 주소록과 초안을 Electron safeStorage로 암호화합니다. 답장 초안에는 원본 메일 사본도 포함됩니다. Codex 인증은 별도 CODEX_HOME에서 공식 CLI가 관리합니다. Gmail 연결 해제 시 해당 계정의 초안을 지웁니다. 저장한 연락처는 유지됩니다. [Google 계정 연결 관리](https://myaccount.google.com/connections)에서 권한을 철회할 수 있습니다.

## 개발 및 검증

Node.js 22.12 이상에서 저장소 루트에서 `npm ci` 후 `npm start`로 실행합니다. 소스 실행 시 Codex CLI는 별도로 설치합니다. `npm install -g @openai/codex@0.179.0` 또는 Homebrew 설치를 사용할 수 있습니다. `npm run build`는 단일 HTML 체험판을 만듭니다. Linux x86_64에서 `npm test`는 Chromium에서 예시 UI와 모의 Gmail·AI 연동을 검사합니다. 배포용 ZIP 재생성은 같은 환경에서 `bash prepare.sh` 후 `bash pack.sh`를 실행합니다. 크로스 빌드에는 Apple 공증과 macOS의 ASAR 무결성 강제 설정이 포함되지 않습니다.

## 참고 자료

- [Apple Mail 보기 설정](https://support.apple.com/guide/mail/change-viewing-settings-cpmlprefview/mac)에서 목록과 미리보기 분리를 참고했습니다.
- [Spark Smart Inbox](https://sparkmailapp.com/features/smart_inbox)에서 계정 통합과 자동 분류, [Twobird](https://www.twobird.com/)에서 본문과 답장 흐름을 참고했습니다. 가로 대화 카드와 날짜별 이동은 이 앱에 맞게 설계했습니다.
- [Codex 인증](https://developers.openai.com/codex/auth/)과 [비대화형 실행](https://developers.openai.com/codex/noninteractive/), [Google 데스크톱 OAuth](https://developers.google.com/identity/protocols/oauth2/native-app), [Gmail 대화 API](https://developers.google.com/workspace/gmail/api/guides/threads)를 사용합니다.
- 체험용 인물 사진은 [Random User](https://randomuser.me/)에서 가져왔습니다. 인물 이름과 내용은 가상입니다. Codex는 [Apache 2.0](assets/Codex-LICENSE) 라이선스로 배포됩니다.
