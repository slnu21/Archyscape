# Archyscape — 작업 추적

> 세션 간에 살아남는 **단일 진실 소스**. 진행 중 작업·백로그·미결 결정을 여기에 둔다. 새 세션은 먼저 이 파일을 읽는다.
> 완료된 작업은 항목을 **제거**하고 `docs/개발로그/YYYY-MM-DD-NN-<slug>.md` 를 새로 생성(1 커밋 = 1 파일). 진입점은 `docs/개발로그/INDEX.md`.

## 밤샘 자율 진행 계획 (2026-11-04 밤 → 11-05 아침)

목표: **아침에 목업(`mockups/archyscape-editor.html`) 수준을 실제 앱으로 사용** + 파일 저장/열기 + undo/redo + 설치 파일.
Atlas 프로젝트 #40 · GitHub `slnu21/Archyscape`(private).

승인 범위(사용자 확인 완료):
- 의존성: react·react-dom·@tauri-apps/api·@tauri-apps/plugin-dialog·zustand / @tauri-apps/cli·typescript·vite·@vitejs/plugin-react·vitest·@types/* / Rust tauri 2·tauri-plugin-dialog·serde·serde_json. **목록 밖 의존성은 추가하지 말고 백로그에 기록.**
- 머지마다 `origin main` push 허용. force push·태그·릴리스 금지.
- 범위: 0–6 필수, 7은 여유 시.

| # | slug | 내용 | 검증 |
|---|---|---|---|
| 0 | `bootstrap` | Tauri2+React19 골격(Queuey 구조 미러: `src/app`, `src/src-tauri`), CLAUDE.md, ADR 0001(스택·자체 SVG 렌더러)·0002(archyscape/0.1 스키마), 아이콘 | tsc+vite build, cargo build, 창 기동 |
| 1 | `doc-model` | `app/core` 순수 TS: 타입·카탈로그·box/route·투영·영향 분석·시나리오·MD/JSON 내보내기·파싱/검증·편집 명령·히스토리·예제 문서 | vitest |
| 2 | `editor-canvas` | zustand 스토어, 팬/줌, 노드·그룹·엣지 렌더, 드래그+스냅+자동 소속, 팔레트 DnD, 연결 도구, 삭제, 속성 패널, 레이어 추가/이름/종류, 비춰 보기, undo/redo | vitest + CDP |
| 3 | `layer-nav` | 지도형 네비게이터, 분해도, 영향 분석 UI | CDP |
| 4 | `flow-playback` | 타임라인·재생(편집/분해도), 단계 추가/삭제 | vitest + CDP |
| 5 | `file-io` | Rust 커맨드 read/write, 열기/저장/다른 이름, dirty 표시, 내보내기 파일(MD/JSON)+클립보드 | cargo test + CDP |
| 6 | `release-build` | 릴리스 빌드·설치 파일, e2e 스모크 일괄, 인수인계 | 클린 빌드 경고 0 |
| 7 | `anchor-snap` | 참조 레이어 선택·Alt 들여다보기·앵커 스냅+관계 제안·"위 레이어에 만들기" | vitest + CDP |

## 밤샘 2차 계획 (2026-11-05 밤 → 11-06 아침)

사용자 확인: 위 순서대로 진행, **머지마다 `origin main` push 허용**(태그·릴리스·force push 금지). 새 의존성 없이 — 필요하면 추가하지 말고 여기에 기록.
MCP 서버는 사용자 제안에 따라 **에이전트 매뉴얼 + CLI + 앱 다시 불러오기**로 바꿈(의존성 0, 나중에 MCP 는 이 CLI 를 감싸면 됨).

| # | slug | 내용 | 검증 |
|---|---|---|---|
| 1 | `image-export` | 현재 레이어·분해도 → SVG/PNG 파일, PNG 클립보드 복사(파워포인트 붙여넣기). 항상 밝은 테마, 배경 흰색/투명 | vitest + cargo + e2e |
| 2 | `anchor-drift` | 관계는 있는데 아래 요소와 위치가 어긋난 요소 표시·"앵커에 정렬"(하나/레이어 전체) | vitest + e2e |
| 3 | `step-reorder` | 시나리오 단계 순서 바꾸기 | vitest + e2e |
| 4 | `rack-units` | 랙 U 슬롯(스키마 선택 필드) | vitest + e2e |
| 5 | `html-viewer` | 파일 하나짜리 인터랙티브 뷰어 내보내기(레이어·분해도·흐름·영향) | e2e |
| 6 | `custom-library` | 내 개체 공용 라이브러리(앱 상태 폴더, 문서로 가져오기/내보내기) | vitest + e2e |
| 7 | `agent-guide` | 에이전트 매뉴얼 + `archyscape` CLI(validate·summary·impact) + 외부 변경 다시 불러오기 | vitest + e2e |

마지막: 설치 파일·포터블 갱신(`release\`), 인수인계(다음 세션 시작 메시지).

## 자율 진행 3차 계획 (2026-11-06~)

사용자 결정(2026-11-06):
- 스키마 선택 필드 추가 허용: `attrs`(키-값), `endpoints`(접속), 일반 카드 `w`/`h`. 버전은 0.1 그대로.
- 영어는 **앱 UI + HTML 뷰어만**. Markdown·AI 내보내기·CLI 는 한국어 유지.
- 이번 기능에 필요한 의존성은 판단해서 진행해도 됨. 머지마다 push, 태그·릴리스·force push 는 하지 않음.
- 1) 위에 많이 올리기 = **B안**: 위 요소가 늘면 아래 앵커 안에 격자로 정렬하고, 모자라면 앵커가 커지며 그 아래도 이어서 커진다.
- 2) 접속: 비밀번호는 저장하지 않음(각 프로그램이 인증 창을 띄움). 내보내기에 **IP 숨기기** 옵션. 자유 속성은 툴팁 또는 카드 아래 항상 표시.

| # | slug | 내용 | 검증 |
|---|---|---|---|
| 1 | `i18n` | ko/en 사전, OS 언어 감지 + 파일 메뉴에서 바꾸기(기억), HTML 뷰어 | vitest + e2e |
| 2 | `anchor-grow` | 아래 요소를 끌면 위 요소도 따라옴(Shift = 혼자), 일반 카드 크기, 위 요소 격자 정렬 + 앵커 자동 확장(연쇄), 한 번에 되돌리기 | vitest + e2e |
| 3 | `node-attrs` | 자유 속성 키-값, 툴팁/항상 표시(키별 고정), 내보내기·CLI·매뉴얼 반영 | vitest + e2e |
| 4 | `endpoints` | SSH·RDP·VNC·웹 접속 정보, 우클릭 메뉴·더블클릭, Rust 실행(셸 없이), VNC 뷰어 경로 설정, 내보내기 IP 숨기기 | vitest + cargo + e2e |
| 5 | `notices` | THIRD-PARTY-NOTICES(npm + Rust 간접 의존 전체) | 생성 스크립트 + test |

마지막: 설치 파일 갱신, 인수인계.

## 4차 — 사용성·규모 개선 (2026-11-07 점검, 사용자 승인: 순서대로 진행 + 머지마다 push)

근거: [사용성·규모 점검](design/reviews/2026-11-07-ux-review.md)(닐슨 10원칙 + `scripts/perf.mjs` 측정 + 경쟁 비교). 사람 테스트는 [진행표](design/reviews/usability-test-kit.md) — 2번 다음에 1회 권장.

| # | slug | 내용 | 크기 |
|---|---|---|---|
| 1 ✅ | `ux-polish` | 파일 메뉴 Esc · 접속 줄 너비 · 영어 잘림 · 관계 코드를 사람 말로 · 영향 분석 결과를 패널 위로 | 작음 |
| 2 ✅ | `canvas-space` | 레이어 지도 접기 · 타임라인 접기 · 안내 줄 · 작은 배율 글자 숨김(LOD) · 분해도 겹침 | 중간 |
| 3 ✅ | `grow-no-overlap` | 앵커 확장 시 옆 요소 밀어내기/빈 쪽 확장/겹침 경고 | 중간 |
| 4 ✅ | `find-import` | 요소 찾기(Ctrl+F) + CSV 가져오기(미리 보기, 자동 배치) | 큼 |
| 5 ✅ | `perf-scale` | memo · 화면 밖 생략 · 끄는 것만 다시 그리기. 목표 2,500개 끌기 ≤33ms | 중간 |
| 6 ✅ | `onboarding` | 새 문서 템플릿 · 빈 캔버스 안내 · 첫 실행 안내 · 팔레트 클릭/키보드 · aria-label | 중간 |

## 진행 중

(없음 — 4차 계획 1–6 모두 완료(2026-11-07), 설치 파일 갱신. 다음: 사람 사용성 테스트([진행표](design/reviews/usability-test-kit.md)) 결과와 수동 확인 결과로 다음 작업을 사용자와 고른다)

## 아침 확인 (사용자)

- 설치 파일: `release\Archyscape_0.1.0_x64-setup.exe`(또는 `release\Archyscape-portable.exe`), CLI: `release\archyscape.mjs` — 3차(영어·쌓기·속성·접속·고지)까지 포함
- 1차 수동 확인 5항목: [데브로그 06](개발로그/2026-11-04-06-release-build.md#수동-확인-항목-아침) — 결과 대기
- 2차 수동 확인:
  1. 내보내기 › 이미지 → PNG 복사 → 파워포인트 붙여넣기 / SVG 저장 → 삽입
  2. 내보내기 › 뷰어 → HTML 저장 → 다른 PC·브라우저에서 열기
  3. 내보내기 › 에이전트 → 매뉴얼을 Claude Code 에 주고 파일 고치게 → 앱이 다시 불러오기 제안
  4. 랙 선택 → 정면도 자동 배치, 장비 U 입력
  5. 단계 칩 끌어 순서 바꾸기(실제 마우스)
- 3차 수동 확인:
  1. 파일 ▾ → 언어 → English: 화면 전체·내보낸 뷰어가 영어, 다시 켜도 유지
  2. 호스트를 끌면 그 위 VM·서비스가 따라오는지, `Shift`+끌기는 혼자, 한 호스트에 VM 여러 개 놓으면 나란히 + 호스트·랙 확장
  3. 속성: 마우스 오버 툴팁, 📌, "항상 표시", 이미지 내보내기에 속성 줄
  4. 접속: 실제 SSH(Windows Terminal 새 탭에서 비밀번호/키 인증)·RDP(mstsc 자격 증명 창)·웹(기본 브라우저), VNC 뷰어 지정 후 열기
  5. 내보내기 › IP 숨기기 켜고 PNG 복사·뷰어 저장 → IP 가 안 보이는지
  - 2026-11-07 실제 OS 마우스로 대신 확인: 1·2·3·5(만들어질 내용 기준) 전부 PASS, 4 는 127.0.0.1 로 SSH(wt)·RDP(mstsc) 창이 실제로 뜨는 것까지. 남은 것: 실제 서버 인증, 웹 열기, VNC 뷰어, PNG 복사·뷰어 저장 결과 파일
- 4차 수동 확인:
  1. 레이어 지도·단계 목록 ▾ 접기 → 앱을 다시 켜도 접힌 채인지, 작은 창(노트북)에서 지도 크기
  2. 호스트에 VM 을 여러 개 놓아 호스트가 커질 때 옆 카드가 밀려나고 알림에 "커짐 · 밀어냄"
  3. `Ctrl+F` 로 이름·IP 찾기 → Enter 로 그 레이어·가운데
  4. 실제 엑셀 자산 대장을 CSV(UTF-8 또는 한국어 기본 CSV)로 저장해 파일 ▾ → CSV 가져오기 — 미리 보기·배치가 쓸 만한지
  5. 큰 문서에서 끌기·레이어 전환이 부드러운지(`src\` 에서 `node scripts/perf.mjs` 로 숫자 확인 가능)
  6. 처음 실행 안내(설정 폴더를 지우거나 다른 PC)·빈 문서 안내·팔레트 항목을 눌러 넣기
  - 2026-11-07 실제 OS 마우스·키보드로 대신 확인: 1–6 전부 PASS. 실제 창을 1280×760 으로 줄여 지도 240px, 실제 파일 대화상자로 CP949 CSV(추가 8·갱신 1·건너뜀 1, 글자 깨짐 없음), 2,564개 문서에서 실제 끌기 프레임 중앙 17ms(전체 맞춤 95% 50ms), 레이어 지도 클릭 → 전환 148–153ms(전체 맞춤)·88–95ms(배율 1). 남은 것: 사용자의 실제 자산 대장으로 가져오기 쓸 만한지

## 백로그

- 내 개체 라이브러리 파일 가져오기/내보내기(다른 PC 와 공유) — 지금은 앱 상태 폴더 library.json 복사
- 단일 인스턴스(이미 떠 있으면 그 창에서 열기) — tauri-plugin-single-instance, 새 의존성 확인
- MCP 서버(AI 질의·편집) — 2차 계획 7번 CLI 를 감싸는 얇은 층으로 후속 검토(SDK 는 새 의존성)
- ELK 자동 정렬, 직교 라우팅 장애물 회피(libavoid) — 새 의존성, 확인 필요
- 클라우드 리소스 팔레트(확장 구조 검토)

---

**갱신 규칙**
- 새 작업 착수 → 진행 중에 항목 추가(시작일 + slug + 다음 단계 + 미결 결정). `/work` 가 자동 등록.
- 단계 전환·세션 종료 → 진행 중 항목의 "다음" 메모 최신화.
- 작업 완료 → 항목 제거 + `docs/개발로그/YYYY-MM-DD-NN-<slug>.md` 생성 + `INDEX.md` 해당 날짜 섹션 상단에 한 줄. `/devlog` 가 처리. 슬러그는 영문 키워드 1-3개 kebab-case.
- 백로그 → 진행 중 promote 시 위 규칙 동일.
