# 2026-11-05-05 recent-autosave — 최근 파일·자동 저장(복구)

## 무엇을
- **최근 파일**: 파일 메뉴에 최근에 열거나 저장한 파일 8개를 보여 준다(이름 + 폴더). 없어진 파일을 누르면 오류 알림을 띄우고 목록에서 뺀다.
- **자동 저장(복구본)**: 저장 안 한 변경이 있으면 15초마다 앱 데이터 폴더의 `recovery.archyscape` 에 원래 파일 경로·시각과 함께 쓴다. **사용자의 파일은 덮지 않는다.**
  - 지우는 때: 저장·열기·새 문서 등으로 깨끗해지거나, 닫을 때 "버리기"를 고르면 지운다.
  - 복구 제안: 앱이 비정상 종료돼 복구본이 남으면, 다음 시작 때 위쪽에 "저장하지 않은 작업이 남아 있어요 — 제목 · 파일 · 시각 [복구] [버리기]"를 띄운다.
  - 복구하면 문서가 원래 경로와 함께 "저장 안 됨" 상태로 열린다. Ctrl+S 로 원래 파일에 저장한다.
- 닫기: 깨끗한 상태에서도 복구본을 정리한 뒤 닫도록 바꿨다(항상 preventDefault → destroy).

## 결정
- 상태 파일은 Rust 커맨드 `app_state_read/write/remove` 로, 이름 화이트리스트(영소문자·숫자·하이픈 + .json/.archyscape)만 허용한다. 경로 구분자는 받지 않는다.
- 상태 폴더는 `ARCHYSCAPE_STATE_DIR` 로 바꿀 수 있다. e2e 가 사용자의 실제 최근 목록·복구본을 건드리지 않게 하려는 것이다.
- **복구 제안이 떠 있는 동안에는 복구본을 건드리지 않는다**(자동 저장·열기 모두). 그렇지 않으면 사용자가 고르기 전에 지난 작업이 덮인다. 같은 이유로 시작 순서는 복구본 읽기 → 파일 연결 문서 열기다.
- 복구를 누를 때 지금 문서에 변경이 있으면 먼저 버릴지 묻는다.
- 브라우저(dev 서버)에서는 localStorage 로 대신한다.
- 창이 여러 개면 복구본 하나를 함께 쓴다. 단일 인스턴스는 백로그(새 의존성 확인 필요).

## 파일
- `src-tauri/src/appstate.rs`(+test 3), `lib.rs`(커맨드 3)
- `app/core/session.ts`(+test 7): 최근 목록 push/remove/parse, 복구본 직렬화·검증, 시각 표시
- `app/platform/appstate.ts`, `app/ui/session.ts`, `RecoveryBar.tsx`(새 파일), `FileMenu.tsx`, `fileActions.ts`, `App.tsx`, `main.tsx`(e2e 창구), `styles.css`
- `scripts/e2e.mjs`: recent-autosave 묶음 15항목, 상태 폴더를 임시 폴더로

## 검증
- build 경고 0 · vitest **126** · cargo test **7** · clippy 0 · release build 경고 0
- e2e **89 PASS**(74 + 15), 두 번 연속 `RESULT=OK`
- 실제 앱 캡처로 복구 막대·최근 파일 메뉴 확인