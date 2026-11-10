# Microsoft Store 제출

md-reader 와 같은 길 — **미서명 MSIX 를 올리고 Microsoft 가 재서명**한다. 코드 서명 인증서가 필요 없다.

## 순서
1. Partner Center 에서 앱 이름 **Archyscape** 예약 → 패키지 ID(Identity Name · `CN=…` Publisher · 게시자 표시 이름).
2. `cd src && npx tauri build --no-bundle` → `powershell -File packaging/pack-msix.ps1 -IdentityName … -Publisher … -PublisherDisplay …`.
3. Partner Center 에 `packaging/build/Archyscape_<버전>_x64.msix` 업로드. 리스팅 문구 [store-listing.md](store-listing.md), 스크린샷 `screenshots/`(1440×900, ko·en 각 4장), 개인정보 처리방침 URL = 이 저장소의 [`docs/legal/privacy.md`](../legal/privacy.md) 공개 주소.
4. 제출 양식: 카테고리 개발자 도구(또는 생산성), 연령 등급 설문(사용자 간 온라인 콘텐츠 없음), `runFullTrust` 사용 사유 — "데스크톱 앱: 사용자가 고른 위치에 문서를 저장하고, 사용자가 연 접속 주소를 Windows 프로그램(ssh·mstsc·VNC 뷰어·브라우저)에 넘겨 실행".

## 로컬 확인(2026-11-10, v0.3.0, 개발자 모드 `-Register`)
- 패키지 문맥에서 실행(`Invoke-CommandInDesktopPackage`)·시작 메뉴 실행(`shell:AppsFolder\…!Archyscape`) 모두 창이 뜸.
- 파일 인자(`.archyscape`)로 열기 → 창 제목에 문서 이름. 매니페스트에 `.archyscape` 연결 등록 확인.
- 상태 파일은 Windows 가 `%LOCALAPPDATA%\Packages\SlnU.Archyscape_…\LocalCache\Roaming\com.slnu21.archyscape` 로 옮겨 쓴다(파일 시스템 가상화). Archyscape 는 상태 폴더를 탐색기로 여는 기능이 없어 md-reader 가 겪은 "폴더가 없다" 문제는 해당 없음. NSIS 판에서 쓰던 `%APPDATA%` 상태(최근 파일·내 개체)는 가상화가 읽기를 실제 폴더로 넘겨 그대로 보인다.
- **아직 못 본 것**: 패키지 안에서 CDP e2e 전체(패키지 프로세스가 환경 변수를 물려받지 않아 디버깅 포트를 못 켬 — WebView2 정책 레지스트리로 켜는 방법은 사용자 확인이 필요해 보류), 접속 실행(wt·mstsc)을 패키지 안에서 실제로.
- 시험 등록은 지웠다.

## WebView2
Windows 11 은 기본 탑재. Windows 10 에서 없을 수 있다 — md-reader `docs/deployment/webview2.md` 참고(MSIX 의존성 선언 또는 고정 런타임). 첫 제출은 Win11 기준으로 하고 Win10 은 신고가 오면.

## Store 밖(GitHub 릴리스)
NSIS 설치 파일은 서명이 없어 SmartScreen 경고가 뜬다(README 에 안내). 필요하면 Azure Trusted Signing 을 검토.
