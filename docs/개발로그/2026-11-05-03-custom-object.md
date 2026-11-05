# 2026-11-05-03 custom-object — 이름 붙여 쓰는 "내 개체"

## 요청
기본 개체 말고, 내가 마음대로 이름을 붙여 쓰는 커스텀 개체가 있었으면 좋겠다.

## 무엇을
- 팔레트 맨 위에 **내 개체** 칸을 두고, **＋ 새 개체**로 편집기를 연다.
  - 이름(예: CCTV·PLC·NAS)
  - 아이콘 31종 중 하나(범용 7종 추가: generic·chip·camera·printer·phone·cloud·key), 또는 아이콘 대신 **1–2자 글자**
  - **동작 기준** 종류(기본 "일반 카드", 서버·구역 등. 그룹 종류를 고르면 그룹으로 동작)
- 만든 항목은 다른 팔레트 항목처럼 끌어다 놓는다. 이름은 "CCTV 1", "CCTV 2"…로 붙는다.
- 항목의 ✎ 또는 두 번 누르기로 고친다. 고치면 이미 놓인 요소에 바로 반영된다. 삭제하면 요소는 남고 기본 종류로 돌아간다(Ctrl+Z 로 복구).
- 속성 패널 "종류"에서 이미 놓인 요소를 내 개체로 바꾸거나 기본 종류로 되돌린다(그룹/일반 성격이 같은 것끼리만).
- AI 내보내기 Markdown 에 `CCTV (사용자 개체 · 워크스테이션 기준)` 으로 나온다.
- 대화상자가 열려 있으면 캔버스 단축키(Delete 등)를 쓰지 않는다. Esc 는 대화상자를 닫는다.

## 결정
- 노드의 `type` 은 늘 기본 종류이고, `custom` 은 보이는 것만 바꾼다. 그래서 기하(그룹 좌표)·앵커 관계 제안·영향 분석에 손대지 않았다. 스키마는 선택 필드만 더한 것이라 `archyscape/0.1` 을 유지한다. 근거는 ADR 0002 추가 절.
- 정의는 문서에 저장한다(파일과 함께 다니고 AI 내보내기에 포함). 여러 문서가 함께 쓰는 앱 전역 라이브러리는 백로그로 둔다.

## 파일
- `app/core/types.ts`(CustomType·types·custom), `app/core/custom.ts`(+test 18), `query.ts`(newId 에 types), `serialize.ts`(검증·보존), `exporter.ts`
- `app/ui/CustomTypeEditor.tsx`(새 파일), `Palette.tsx`, `Canvas.tsx`(custom: 드롭), `LayerScene.tsx`(NodeIcon·글자), `Explode.tsx`, `Panel.tsx`(종류 바꾸기), `icons.tsx`(7종·글자), `App.tsx`(대화상자 중 단축키 막기), `styles.css`
- `scripts/e2e.mjs`: custom-object 묶음 12항목
- ADR 0002 추가 절, README

## 검증
- build 경고 0 · vitest **119** · release build 경고 0
- e2e **74 PASS**(62 + 12) `RESULT=OK`
- 실제 앱 화면 캡처로 팔레트·편집기·글자 아이콘 확인