# 개인정보 처리방침 / Privacy Policy

- **제품 / Product:** Archyscape (Windows 데스크톱 앱 / Windows desktop app)
- **시행일 / Effective date:** 2026-11-10
- **게시자 / Publisher:** SlnU (`slnu21`)
- **문의 / Contact:** `archy@ondolworks.com`

> Microsoft Store 등록에 필요한 공개 개인정보 처리방침입니다. 이 저장소의 공개 URL 로 게시합니다.

---

## 한국어

**Archyscape**(이하 "본 앱")는 **오프라인으로 동작**하는 인프라 구성도 도구입니다. 본 앱은 개인정보를 **수집하지 않으며, 어떤 데이터도 외부 서버로 보내지 않습니다.**

### 1. 수집하는 정보
없습니다. 계정·로그인이 없고, 이름·이메일·위치 같은 개인 식별 정보를 요구하거나 수집하지 않습니다. 사용 통계·오류 보고·광고·추적 기능이 없습니다.

### 2. 기기에 저장하는 것(로컬 전용)
사용자가 만든 문서(`.archyscape`)는 사용자가 고른 위치에만 저장됩니다. 본 앱이 따로 저장하는 것은 아래가 전부이며, 모두 사용자 기기의 앱 데이터 폴더에만 있습니다.

- **최근 파일 목록**(`recent.json`) — 최근에 연 파일 경로 8개.
- **복구본**(`recovery.archyscape`) — 저장하지 않은 변경의 사본. 비정상 종료 뒤 복구용이며, 저장·닫기 하면 지웁니다.
- **설정**(`prefs.json`) — 화면 언어, 화면 배치, 재생 배속, 내보내기에서 IP 숨기기 여부, VNC 뷰어 경로 등.
- **내 개체 라이브러리**(`library.json`) — 사용자가 만든 개체 종류(이름·아이콘).
- **화면 표시 엔진 데이터** — Microsoft Edge WebView2 가 쓰는 캐시.

위치: `%APPDATA%\com.slnu21.archyscape`, `%LOCALAPPDATA%\com.slnu21.archyscape`(Microsoft Store 설치본은 Windows 가 패키지 폴더 `%LOCALAPPDATA%\Packages\...` 안으로 옮겨 저장합니다). 이 폴더를 지우면 위 데이터가 모두 삭제됩니다. Store 설치본을 제거하면 대개 함께 지워집니다.

### 3. 네트워크
본 앱은 외부 서버와 통신하지 않습니다. 업데이트 확인도 하지 않습니다. 콘텐츠 보안 정책(CSP)으로 원격 리소스 불러오기·전송을 막습니다.

- **접속 기능** — 요소에 적어 둔 SSH·RDP·VNC·웹 주소를 사용자가 열면, 본 앱은 그 주소를 Windows 의 해당 프로그램(Windows Terminal의 ssh, 원격 데스크톱 `mstsc`, 사용자가 지정한 VNC 뷰어, 기본 웹 브라우저)에 넘겨 실행할 뿐입니다. 이후 통신과 인증은 그 프로그램이 합니다. 본 앱은 비밀번호를 저장하지 않습니다.
- (앱의 설치·업데이트는 Microsoft Store 설치본이면 Microsoft 가 처리하며, 이 방침의 범위 밖입니다.)

### 4. 내보내기와 AI 에이전트
- 내보내기(Markdown·JSON·이미지·HTML 뷰어)는 사용자가 고른 위치에 파일로 저장하거나 클립보드에 복사합니다. 그 뒤 파일을 누구와 어떻게 나누는지는 사용자가 정합니다. 내보낼 때 **IP 숨기기**로 접속 정보를 뺄 수 있습니다.
- 에이전트 매뉴얼·CLI 를 써서 AI 에이전트가 문서 파일을 읽거나 고치게 할 수 있습니다. 에이전트가 읽어 간 내용은 **그 에이전트 프로그램이 처리**하며(많은 에이전트가 자신의 온라인 서비스로 보냅니다), 그 처리는 해당 제공자의 개인정보 처리방침을 따릅니다. 본 앱 자체는 에이전트와 네트워크로 연결하지 않습니다.

### 5. 제3자 구성요소
화면 표시에 Windows 의 **Microsoft Edge WebView2 런타임**을 씁니다. WebView2 자체의 데이터 처리는 Microsoft 정책을 따릅니다. 오픈소스 구성요소 고지는 [THIRD-PARTY-NOTICES](../../THIRD-PARTY-NOTICES.md)에 있습니다.

### 6. 아동의 개인정보
개인정보를 수집하지 않으므로 아동을 포함한 누구의 개인정보도 수집하지 않습니다.

### 7. 방침의 변경
외부와 통신하는 기능을 넣게 되면 이 방침을 먼저 고치고 릴리스 노트·스토어 페이지에 알립니다. 변경 내역은 이 문서의 공개 저장소 기록으로 볼 수 있습니다.

### 8. 문의
`archy@ondolworks.com`

---

## English

**Archyscape** ("the app") is an **offline** infrastructure diagramming tool. The app **does not collect personal information and sends no data to any external server.**

### 1. Information collected
None. There are no accounts or sign-in, and the app does not ask for or collect personally identifying information such as name, email or location. There is no analytics, crash reporting, advertising or tracking.

### 2. What is stored on your device (local only)
Your documents (`.archyscape`) are saved only where you choose. Apart from them, the app stores only the following, in the app data folder on your device:

- **Recent files** (`recent.json`) — paths of the 8 most recently opened files.
- **Recovery copy** (`recovery.archyscape`) — a copy of unsaved changes for restoring after a crash; removed when you save or close.
- **Settings** (`prefs.json`) — UI language, layout, playback speed, whether to hide IPs in exports, the VNC viewer path, etc.
- **My objects library** (`library.json`) — element types you created (name, icon).
- **Display engine data** — caches used by Microsoft Edge WebView2.

Location: `%APPDATA%\com.slnu21.archyscape` and `%LOCALAPPDATA%\com.slnu21.archyscape` (for the Microsoft Store version, Windows redirects these into the package folder under `%LOCALAPPDATA%\Packages\...`). Deleting these folders removes all of the above. Uninstalling the Store version usually removes them too.

### 3. Network
The app does not communicate with external servers and does not check for updates. A Content Security Policy blocks loading or sending remote resources.

- **Connections** — when you open an SSH, RDP, VNC or web address stored on an element, the app only hands that address to the corresponding Windows program (ssh in Windows Terminal, Remote Desktop `mstsc`, the VNC viewer you chose, or your default web browser). That program does the communication and sign-in. The app never stores passwords.
- (Installation and updates of the Microsoft Store version are handled by Microsoft and are outside this policy.)

### 4. Exports and AI agents
- Exports (Markdown, JSON, images, HTML viewer) are saved to a location you choose or copied to the clipboard; what you do with them afterwards is up to you. **Hide IPs** removes connection details from exports.
- With the agent manual and CLI you can let an AI agent read or edit document files. Content an agent reads is **processed by that agent program** (many agents send it to their online service) under that provider's privacy policy. The app itself does not connect to agents over a network.

### 5. Third-party components
The app uses Windows' **Microsoft Edge WebView2 runtime** for display; WebView2's own data handling follows Microsoft's policies. Open-source notices are in [THIRD-PARTY-NOTICES](../../THIRD-PARTY-NOTICES.md).

### 6. Children's privacy
Because no personal information is collected, none is collected from anyone, including children.

### 7. Changes
If a feature that communicates externally is ever added, this policy will be updated first and announced in the release notes and on the Store page. The history of this document is visible in the public repository.

### 8. Contact
`archy@ondolworks.com`
