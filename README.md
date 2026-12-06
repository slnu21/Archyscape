<div align="center">

# Archyscape

*레이어로 쌓아 보는 온프레미스 인프라 아키텍처 디자인 툴*

[**브라우저에서 바로 써 보기**](https://archy.ondolworks.com/ko/) · [**내려받기(GitHub 릴리스)**](https://github.com/slnu21/Archyscape/releases/latest) · Windows 10/11 · 오프라인 · MIT

<img src="docs/deployment/screenshots/02-impact-ko.png" alt="분해도에서 UPS-1 영향 분석 — 위 레이어의 VM·서비스까지 붉게 표시" width="860">

</div>

> **0.x 초기 버전입니다.** 실제로 쓰면서 다듬는 중이라 화면과 동작이 바뀔 수 있습니다. 불편한 점은 [이슈](https://github.com/slnu21/Archyscape/issues)로 알려 주세요.

## 왜

인프라 구성도는 보통 그림 한 장이라 "이 서비스는 어느 VM에서, 그 VM은 어느 호스트·랙·전산실에서 도는가"를 따라가기 어렵습니다. Archyscape는 **건물 → 장비 → 가상화 → 서비스**를 같은 좌표의 레이어로 겹쳐 그리고, 레이어 사이 관계를 모델로 저장합니다. 그래서 그림이 곧 데이터가 됩니다.

## 주요 기능

- 무한 캔버스 + 드래그 앤 드롭 팔레트(구역·네트워크·서버/랙/UPS·가상화·소프트웨어)
- 레이어별 편집, 아래 레이어 비춰 보기
- 쌓아 그리기: 아래 요소를 끌면 위에 놓인 요소가 따라오고(`Shift` = 혼자), 한 요소 위에 여럿을 올리면 나란히 놓이며 아래 요소·랙·구역이 그만큼 커짐
- 게임 지도 같은 레이어 네비게이터, 전체 레이어 분해도(아이소메트릭)
- 영향 분석: "UPS-1이 멈추면 어떤 서비스가 멈추나?"
- 흐름 시나리오: 누르는 순서대로 ● 기록, **Shift+클릭**으로 동시 갈래(병렬), 배속, 분해도에서 점 따라가기 — 패킷·데이터가 레이어를 오가며 이동
- AI용 내보내기(Markdown 요약 · JSON 원본), 이미지 내보내기(SVG/PNG · 클립보드 복사 → 파워포인트)
- 평면 계층도 내보내기: 레이어를 가로 띠로 쌓고 아래 상자가 위에 얹힌 것을 받치는 그림(레이어드 아키텍처) — 기술 문서·보고서에 붙이기 좋게. 넣을 레이어·그 밖의 관계 선·제목/범례 선택
- 내 개체: 기본 목록에 없는 장비(CCTV·PLC 등)를 이름·아이콘(또는 글자)을 붙여 만들어 쓰기. 동작은 고른 기본 종류를 따름
- 인터랙티브 HTML 뷰어 내보내기: 파일 하나로 브라우저에서 레이어·분해도·관계·영향 분석·흐름 재생(읽기 전용·오프라인·`#` 링크)
- 에이전트 친화: AI 에이전트용 매뉴얼([AGENT-GUIDE.md](AGENT-GUIDE.md))과 의존성 없는 CLI(`validate`·`summary`·`impact`·`list`·`new-id`), 에이전트가 파일을 고치면 앱이 다시 불러오기 제안
- 한국어·영어 화면(처음엔 OS 언어, **파일 ▾ → 언어**에서 바꾸기). 내보낸 HTML 뷰어도 그 언어로
- 자유 속성: 요소마다 IP·OS·담당자 같은 키-값을 적고, 마우스 오버 툴팁 또는 카드 아래 늘 표시(📌·항상 표시). Markdown·뷰어에도 나옴
- 접속: 요소에 SSH·RDP·VNC·웹 주소를 넣고 더블클릭·우클릭으로 바로 열기(비밀번호는 저장하지 않음, 인증은 각 프로그램이). 내보낼 때 **IP 숨기기**
- 찾기·가져오기: `Ctrl+F` 로 이름·IP·속성을 찾아 그 요소로 바로 이동. **CSV 가져오기**(파일 ▾)로 자산 대장을 한꺼번에 — 랙 안 격자, 올려놓을 곳 위 격자로 자동 배치(UTF-8·EUC-KR)
- 오프라인·로컬 파일(`.archyscape`)

| | |
|---|---|
| <img src="docs/deployment/screenshots/01-edit-ko.png" alt="편집 화면 — 가상화 레이어, 아래 레이어 비춰 보기, 레이어 간 관계"> | <img src="docs/deployment/screenshots/03-flow-ko.png" alt="분해도에서 시나리오 재생 — 동시 갈래 점 두 개"> |

## 시작하기

- Windows 10/11 (WebView2). [GitHub 릴리스](https://github.com/slnu21/Archyscape/releases/latest)에서 설치 파일 `Archyscape_<버전>_x64-setup.exe`(사용자 단위 설치, `.archyscape` 파일 연결) 또는 단일 실행 파일 `Archyscape-portable.exe`를 받으세요. Microsoft Store 판은 준비 중입니다.
- 설치 파일은 아직 코드 서명이 없어 처음 실행할 때 Windows SmartScreen 이 "Windows의 PC 보호" 창을 띄웁니다. **추가 정보 → 실행**을 누르면 됩니다.
- 처음 켜면 예제 문서 "본사 IT 인프라"가 열립니다. **파일 ▾ → 새 문서**로 빈 4레이어 문서를 시작하세요.
- 문서는 로컬 `.archyscape`(JSON) 파일입니다. 네트워크를 쓰지 않습니다.
- **파일 ▾**에 최근 파일 8개가 나옵니다. 저장하지 않은 변경은 15초마다 별도 복구본(앱 데이터 폴더)에 남아, 앱이 비정상 종료돼도 다음 시작 때 복구할 수 있습니다. 사용자의 파일을 덮어쓰지는 않습니다.

| 하고 싶은 것 | 방법 |
|---|---|
| 장비 놓기 | 왼쪽 팔레트에서 캔버스로 끌어다 놓기(랙·구역 안에 놓으면 소속) |
| 내 개체 만들기 | 팔레트 "내 개체"의 ＋ 새 개체 → 이름(예: CCTV·PLC)·아이콘 또는 글자·동작 기준 종류를 고르고, 만든 항목을 끌어다 놓기. 이미 놓인 요소는 패널의 "종류"에서 바꾸기. "라이브러리에도 저장"(기본)하면 다른 문서의 팔레트에도 점선으로 나와 바로 끌어다 쓸 수 있습니다 |
| 랙 U 배치 | 랙 선택 → 패널의 정면도에서 "자동 배치" 또는 장비 선택 → 시작 U·높이 입력(겹치면 거절) |
| 잇기 | `C`(연결 도구) → 출발 요소 → 도착 요소 |
| 레이어 이동 | 오른쪽 아래 레이어 판 클릭, `PgUp`/`PgDn` |
| 큰 구성을 파일로 나누기 | 요소(구역·랙도) 선택 → 패널 "상세 파일"에서 **새 상세 파일 만들기**(이 폴더에 요소 이름으로 만들어 연결) 또는 있는 파일 고르기(이 문서를 먼저 저장). 이미 그린 큰 구성은 **상세 파일로 떼어 내기** — 그 안과 위에 올라앉은 VM·서비스까지 새 파일로 옮기고, 밖에서 들어오던 선은 남은 상자로 다시 잇습니다. 파일을 찾을 수 없으면 ↗ 가 빨간 점선이 됩니다. 카드 오른쪽 위 ↗ 를 누르면 그 파일이 **탭**으로 열리고, 위쪽에 들어온 경로가 보입니다. `Alt+←` 상위 파일, `Ctrl+Tab` 다음 탭, `Ctrl+W` 탭 닫기. 경로는 이 문서 폴더 기준이라 폴더째 옮겨도 이어집니다. 내보내기의 AI 컨텍스트·뷰어에서 **상세 파일 포함**(기본 켬)이면 이어진 파일까지 하나로 묶어, 뷰어에서도 ↗ 로 들어가고 ← 로 돌아옵니다 |
| 가지런히 정리 | 구역·랙을 고르고 패널 **▦ 안 정리** — 안의 요소를 격자로 놓고 상자를 맞춥니다(위에 올라앉은 VM·서비스도 함께). 여러 개를 고르면 **▦ 격자로 정리**. CSV 로 많이 넣은 뒤에 쓰세요. Ctrl+Z 로 되돌리기 |
| 키보드로 요소 고르기 | 캔버스에서 `Tab`/`Shift+Tab` 으로 이 레이어 요소를 위 줄부터 차례로, `Enter` 로 패널 이름 칸 |
| 화면 넓게 쓰기 | 속성 패널은 요소를 고를 때만 캔버스 위에 뜹니다(📌 로 늘 옆에 고정). 레이어 이름·종류는 왼쪽 위 ⚙, 단축키는 오른쪽 위 ?. 팔레트는 « 로 아이콘 막대, 레이어 지도는 머리줄을 끌어 다른 모서리로·⊕/⊖ 로 크기·`M` 으로 숨기기. 시나리오가 없으면 타임라인은 ＋ 시나리오 단추 하나 |
| 위·아래 레이어 관계 | 요소 선택 → 오른쪽 패널 "레이어 간 관계"에서 아래 요소(바로 아래가 아니어도 됨 — 예: 물리 서버 위 Docker)와 종류를 고르고 ＋ 관계. 같은 자리에 쌓인 요소가 기본으로 골라지고 종류도 맞춰 제안 |
| 속성 적기(IP·OS 등) | 요소 선택 → 패널 "속성"에서 ＋ 속성 → 이름·값. 마우스를 올리면 툴팁으로 보이고, 📌 를 누른 것은 카드 아래에 늘 보입니다. 캔버스 위쪽 "속성 ▾"에서 "항상 표시"로 모두 보이게 할 수 있습니다 |
| 서버에 접속하기 | 요소 선택 → 패널 "접속"에서 ＋ 접속 → SSH·RDP·VNC·웹과 호스트(IP)·포트·사용자(SSH). 요소를 **더블클릭**하면 첫 접속을, **우클릭**하면 메뉴에서 골라 엽니다(SSH 는 Windows Terminal, RDP 는 원격 데스크톱, VNC 는 지정한 뷰어 또는 vnc:// 프로그램, 웹은 기본 브라우저). 비밀번호는 저장하지 않으며, 인증은 그 프로그램이 묻습니다 |
| 공유할 때 IP 숨기기 | 내보내기 창 위쪽 **IP 숨기기**를 켜면 Markdown·JSON·이미지·뷰어에서 접속 정보가 빠지고 이름·설명·속성·라벨 속 IP 가 `•••` 로 가려집니다 |
| 요소 찾기 | `Ctrl+F`(또는 오른쪽 위 ⌕) → 이름·IP·속성 일부 → ↑↓ 로 고르고 Enter. 그 레이어로 가서 화면 가운데에 놓습니다 |
| 엑셀 표로 한꺼번에 넣기 | 파일 ▾ → **CSV 가져오기…** → 미리 보기에서 줄마다 추가·갱신·건너뜀을 확인하고 가져오기. 열: 이름(필수)·종류·레이어·소속(랙)·올려놓을 곳(아래 요소 이름)·설명·SSH·RDP·VNC·웹, 나머지 열은 속성. 같은 레이어에 같은 이름이 있으면 속성만 합칩니다. Ctrl+Z 한 번에 취소 |
| 쌓아 그리기 | 아래 요소를 끌면 그 위에 놓인 요소들도 따라옵니다(`Shift`+끌기 = 혼자). 한 호스트에 VM 을 여러 개 올리면 나란히 놓이고 호스트가 커지며, 랙·구역도 품을 만큼 넓어집니다. 카드는 고른 뒤 오른쪽 아래 손잡이로 크기를 바꿀 수 있습니다 |
| 여러 개 다루기 | `Ctrl`+클릭 또는 `Shift`+빈 곳 끌기로 고르기 → 패널에서 정렬·고르게 분배, `Ctrl+C`/`V`/`D` 복사·붙여넣기·복제, 방향키로 조금씩 이동(다른 레이어에 붙이면 같은 자리) |
| 전체 보기 | `E`(분해도) |
| 영향 분석 | 요소 선택 → 영향 분석. 영향 받은 요소에 상세 파일이 걸려 있으면 패널 "상세 파일까지"에 그 파일(전체)이 나오고, 누르면 탭으로 엽니다. `Ctrl+F` 찾기도 상세 파일 안까지 찾습니다 |
| 흐름 기록·재생 | 아래 타임라인 ＋(새 시나리오, 바로 ● 기록) → 요소·연결을 차례로 누르기(분해도에서도, 레이어 넘나들어도) → 같은 출발점에서 동시에 나가는 갈래는 **Shift+클릭**(분해도에서 점이 함께 움직이고, 편집 화면은 다른 레이어 갈래를 레이어 지도에 ∥ 로) → `Esc` 로 기록 끝 → `Space`(⏭ 옆 `1×` 로 배속). 이어서 기록하려면 ● 기록 |
| AI에게 넘기기 | 내보내기 → AI 컨텍스트(Markdown) 복사 또는 파일로 저장 |
| 앱 없는 사람에게 보여 주기 | 내보내기 → 뷰어 (HTML) → HTML 저장. 받은 사람은 브라우저로 열어 레이어·분해도·관계·영향 분석·흐름 재생을 봅니다(읽기 전용, 오프라인). 주소 뒤 `#layer=L2&sel=vm-db` 처럼 화면을 가리킬 수 있습니다 |
| AI 에이전트에게 맡기기 | 내보내기 → 에이전트 → 매뉴얼 복사(또는 저장)·CLI 저장. 에이전트가 파일을 직접 고치고 `node archyscape.mjs validate` 로 검사하면, 앱이 바뀐 파일을 알아채 "다시 불러오기"를 제안합니다. 매뉴얼: [AGENT-GUIDE.md](AGENT-GUIDE.md) |
| 파워포인트·문서에 넣기 | 내보내기 → 이미지 → 레이어·분해도·**계층도(평면 · 레이어 쌓기)** 중 하나를 고르고 **PNG 복사** 후 붙여넣기, 또는 SVG/PNG 저장(SVG 는 확대해도 선명, 파워포인트에서 "도형으로 변환" 가능) |

## 개발

```powershell
cd src
npm install
npm run tauri dev     # 앱 실행
npm test              # 단위 테스트
npm run notices       # THIRD-PARTY-NOTICES.md 다시 만들기(의존성을 바꿨을 때)
```

## 라이선스

MIT © 2026 slnu21 · [개인정보 처리방침](docs/legal/privacy.md)(수집하는 정보 없음) · [오픈소스 고지](THIRD-PARTY-NOTICES.md) · [릴리스 노트](releasenotes/README.md)

---

<div align="center">

## English

*Layered on-premises infrastructure architecture diagrams*

[**Try it in your browser**](https://archy.ondolworks.com/en/) · [**Download (GitHub Releases)**](https://github.com/slnu21/Archyscape/releases/latest) · Windows 10/11 · offline · MIT

<img src="docs/deployment/screenshots/02-impact-en.png" alt="Impact analysis of UPS-1 in the exploded view — affected VMs and services on upper layers in red" width="860">

</div>

> **Early 0.x version.** It is being refined through real use, so screens and behavior may change. Please report anything awkward as an [issue](https://github.com/slnu21/Archyscape/issues).

## Why

Infrastructure diagrams are usually a single picture, so it's hard to trace which VM a service runs on, and which host, rack and server room that VM lives in. Archyscape stacks **building → equipment → virtualization → services** as layers sharing one coordinate space and stores the relationships between layers as a model — the drawing is the data.

## Features

- Infinite canvas with a drag-and-drop palette (zones, network, servers/racks/UPS, virtualization, software)
- Per-layer editing with the layer below shown as a tracing underlay
- Game-map style layer navigator and an isometric exploded view of all layers
- Impact analysis: "what stops if UPS-1 fails?"
- Flow scenario playback across layers: record by clicking in order (Shift+click adds a parallel branch), adjustable speed, the exploded view can follow the moving dot
- AI-ready export (Markdown summary, JSON source) and image export (SVG/PNG, copy to clipboard for PowerPoint)
- Flat layered diagram export: layers stacked as horizontal bands, each box as wide as what sits on it (a classic layered architecture figure) — ready for technical documents and reports. Choose layers, other relation lines, title/legend
- Custom objects: name your own element types (e.g. CCTV, PLC) with an icon or 1–2 letter glyph; they behave like a chosen built-in type
- Interactive HTML viewer export: one self-contained file anyone can open in a browser (layers, exploded view, relations, impact analysis, flow playback; read-only, offline, deep links via `#`)
- Agent-friendly: a manual for AI agents ([AGENT-GUIDE.md](AGENT-GUIDE.md)) and a dependency-free CLI (`validate`, `summary`, `impact`, `list`, `new-id`); the app offers to reload when an agent edits the open file
- Korean and English UI (follows the OS language at first; switch under **File ▾ → Language**). The exported HTML viewer uses the same language. The Markdown/AI export and the CLI stay in Korean
- Stacking: dragging an element brings what sits on it along (Shift+drag moves it alone). Put several VMs on one host and they line up in a grid while the host grows — and the rack and room widen to fit
- Free-form attributes: key–value notes per element (IP, OS, owner…), shown as a hover tooltip or always under the card (📌 pin or "Always"); included in the Markdown export and the viewer
- Connections: store SSH, RDP, VNC or web addresses on an element and open them with double-click or right-click (no passwords are stored; each program handles sign-in). **Hide IPs** when exporting
- Find & import: `Ctrl+F` finds elements by name, IP or attribute and jumps to them. **Import CSV** (File ▾) brings in an asset list at once — laid out in a grid inside racks and on top of the element below (UTF-8 or EUC-KR)
- Offline, local files (`.archyscape`)

| | |
|---|---|
| <img src="docs/deployment/screenshots/01-edit-en.png" alt="Editor — virtualization layer over the layer below, relations across layers"> | <img src="docs/deployment/screenshots/03-flow-en.png" alt="Scenario playback in the exploded view — two parallel branch dots"> |

## Getting started

- Windows 10/11 (WebView2). Get the installer `Archyscape_<version>_x64-setup.exe` (per-user, registers `.archyscape`) or the single executable `Archyscape-portable.exe` from [GitHub Releases](https://github.com/slnu21/Archyscape/releases/latest). A Microsoft Store version is on the way.
- The installer is not code-signed yet, so Windows SmartScreen shows "Windows protected your PC" on first run. Click **More info → Run anyway**.
- The sample "본사 IT 인프라" (HQ IT infrastructure) opens on first launch. Start a blank 4-layer document with **파일 ▾ → 새 문서** (File → New).
- Documents are local `.archyscape` (JSON) files. No network access.
- **파일 ▾** (File) lists the 8 most recent files. Unsaved changes are written every 15 s to a separate recovery copy in the app data folder (never over your file) and offered for restore on the next launch after a crash.

Keys: `C` connect · `V` select · `Tab`/`Shift+Tab` step through elements, `Enter` edit in the panel · `PgUp`/`PgDn` layer · `E` exploded view · `M` show/hide the layer map · `Alt+←` back to the parent file · `Ctrl+Tab` next tab · `Ctrl+W` close tab · `Space` play scenario · `Ctrl+Z`/`Ctrl+Y` undo/redo · `Ctrl+S` save · `Ctrl`+click or `Shift`+drag on empty space to select several · `Ctrl+C`/`V`/`D` copy/paste/duplicate · arrow keys to nudge. To split a large architecture into several files, select an element and **create a new detail file** (or choose an existing one) in the panel — or **move** an already drawn zone or rack, with everything sitting on it, into a detail file (lines from outside are reconnected to the remaining box); ↗ on the card opens it in a tab (paths are stored relative to the document's folder). With **Include detail files** (on by default), the AI context and the HTML viewer export bundle the detail files too, and the viewer lets you click ↗ to go in and ← to come back. Select a zone or rack and press **▦ Tidy inside** to lay its contents out in a grid (or **▦ Tidy into a grid** for several selected elements) — handy after a CSV import. Impact analysis and `Ctrl+F` reach into detail files too: a detail file linked to an affected element counts as affected as a whole. The properties panel floats over the canvas only while something is selected (📌 pins it); layer settings are under ⚙ (top left) and shortcuts under ? (top right). « shrinks the palette to an icon bar; drag the layer map's header to another corner and use ⊕/⊖ for its size.

## Development

```powershell
cd src
npm install
npm run tauri dev
npm test
```

## License

MIT © 2026 slnu21 · [Privacy policy](docs/legal/privacy.md) (no data collected) · [Third-party notices](THIRD-PARTY-NOTICES.md) · [Release notes](releasenotes/README.md)
