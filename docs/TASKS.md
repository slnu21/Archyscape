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

## 진행 중

- [ ] **anchor-snap** — 2026-11-04 시작 · slug: `anchor-snap`(여유 범위)
  - 다음: core/anchor.ts(아래 레이어 후보 찾기·관계 종류 제안) + 테스트 → Canvas 드래그 중 후보 강조·스냅 → 놓으면 관계 제안 토스트/패널 → 참조 레이어 선택·Alt 들여다보기 → "위 레이어에 만들기" → e2e

## 아침 확인 (사용자)

- 설치 파일: `release\Archyscape_0.1.0_x64-setup.exe` (또는 `release\Archyscape-portable.exe`)
- 수동 확인 5항목: [데브로그 06](개발로그/2026-11-04-06-release-build.md#수동-확인-항목-아침)

## 백로그

- 다중 선택·복사/붙여넣기·정렬 도구
- 최근 파일 목록·자동 저장
- 단일 인스턴스(이미 떠 있으면 그 창에서 열기) — tauri-plugin-single-instance, 새 의존성 확인
- THIRD-PARTY-NOTICES 에 Rust 간접 의존 전체 목록(cargo about) — 공개 전
- 단계 순서 바꾸기(드래그)
- UI 문자열 영어(en) 사전 — 계정 규약상 ko/en 이중언어. 1차는 ko, 문자열을 `app/ui/strings.ts`로 모아 두고 en은 후속.
- 인터랙티브 HTML 뷰어 내보내기(P3)
- MCP 서버(AI 질의·편집)
- ELK 자동 정렬, 직교 라우팅 장애물 회피(libavoid) — 새 의존성, 확인 필요
- 랙 U 슬롯 배치
- 클라우드 리소스 팔레트(확장 구조 검토)

---

**갱신 규칙**
- 새 작업 착수 → 진행 중에 항목 추가(시작일 + slug + 다음 단계 + 미결 결정). `/work` 가 자동 등록.
- 단계 전환·세션 종료 → 진행 중 항목의 "다음" 메모 최신화.
- 작업 완료 → 항목 제거 + `docs/개발로그/YYYY-MM-DD-NN-<slug>.md` 생성 + `INDEX.md` 해당 날짜 섹션 상단에 한 줄. `/devlog` 가 처리. 슬러그는 영문 키워드 1-3개 kebab-case.
- 백로그 → 진행 중 promote 시 위 규칙 동일.
