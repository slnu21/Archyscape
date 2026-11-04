# (03) 편집 캔버스 — 자체 SVG 편집기, zustand 스토어, undo/redo, CDP e2e 14건

- 날짜: 2026-11-04 (밤샘 2단계)
- 브랜치: `develop-editor-canvas` · Atlas #40

## 배경

목업의 편집 화면을 실제 앱으로 옮긴다. 목업은 매번 innerHTML 을 다시 그렸지만, 여기서는 `core` 의 순수 명령으로 문서를 바꾸고 React 가 그린다. 그래야 undo/redo·저장·테스트가 한 줄기로 묶인다.

## 변경

- `store/editor.ts` — 문서 히스토리 + 화면 상태(레이어·모드·도구·선택·대기 연결·비춰 보기·영향·뷰·재생). 문서 변경은 `apply(명령)` 하나로만. 드래그는 `preview` → `commitPreview` 로 확정 때 한 번만 쌓는다. 글자 입력은 `coalesce` 키로 1.5초 안의 잇단 편집을 되돌릴 지점 하나로(`history.replace`). 문서가 바뀌면 사라진 대상을 가리키는 선택·영향·시나리오를 정리(`reconcile`).
- `ui/Canvas.tsx` — 팬(빈 곳 드래그)·휠 줌(커서 고정)·노드/그룹 드래그(격자 10, 놓인 곳 그룹으로 자동 소속)·그룹 크기 조절 손잡이·팔레트 드롭·연결 도구(출발→도착)·엣지 선택(투명 굵은 히트 경로).
- `ui/LayerScene.tsx` — 한 레이어 렌더(그룹 큰 것부터 → 엣지 → 카드). 아래 레이어는 ghost 로 17% 투명도.
- `ui/Panel.tsx` — 현재 레이어(이름·종류·위/아래·삭제), 선택 요소(이름·설명·레이어 간 관계 추가/삭제/점프·같은 레이어 연결), 선택 연결(종류·라벨·삭제), 영향 분석 결과.
- `ui/Header.tsx`·`Badge.tsx`·`Palette.tsx`·`ExportModal.tsx`(Markdown/JSON 복사)·`icons.tsx`(목업 아이콘 21종 + 커서·링크).
- `core/keymap.ts` — 키 → 명령(입력 중엔 글자 우선, Ctrl+S/O 는 예외, Alt 는 들여다보기용으로 비움). `core/viewport.ts` — toWorld·zoomAt·fit. `core/text.ts` — 카드 폭 글자 자르기(한글 폭 1, 그 밖 0.58).
- `main.tsx` — e2e 가 CDP 로 상태를 읽도록 `window.__archyscape` 노출.
- `scripts/e2e.mjs` — 입력 도우미(마우스·키·DataTransfer 드롭·React 제어 입력) + 편집 시나리오.
- 앞 단계 정리: `INDEX.md` 의 (02) 줄과 `TASKS.md` 갱신이 상대 경로 실수로 doc-model 머지에서 빠져 이번 커밋에 함께 넣는다.

## 검증

- `npx tsc --noEmit` 0 · `npx vitest run` 8 파일 65 통과
- `npx tauri build --no-bundle` 경고 0
- `node scripts/e2e.mjs` → 14 PASS · `RESULT=OK` (드래그 이동·소속 해제·undo/redo·그룹 이동·팔레트 드롭+소속·패널 이름 변경·Delete·연결 도구·PageUp·영향 분석)

## 결정·함정

- PowerShell 에서 `[IO.File]` 은 PS 위치가 아니라 **프로세스 현재 폴더** 기준 — 상대 경로를 쓰면 엉뚱한 곳을 찾는다. 절대 경로로.
- HTML5 드래그 앤 드롭은 CDP 입력으로 재현이 어려워 `DataTransfer` + `DragEvent('drop')` 를 직접 쏜다.

## 비목표

- 다중 선택·복사/붙여넣기·정렬 도구 — 백로그.
