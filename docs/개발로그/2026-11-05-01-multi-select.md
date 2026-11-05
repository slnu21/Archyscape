# 2026-11-05-01 multi-select — 여러 요소 고르기·복사/붙여넣기·정렬

## 무엇을
- **고르기**: `Ctrl`+클릭으로 넣고 빼기, `Shift`(또는 `Ctrl`)+빈 곳 끌기로 사각형 고르기(`Ctrl`이면 기존 묶음에 더함), `Ctrl+A`로 현재 레이어 전체.
- **묶음 이동**: 고른 묶음 안의 요소를 끌면 함께 이동(되돌릴 지점 하나), 방향키로 10, `Shift`+방향키로 50씩.
- **복사/붙여넣기**: `Ctrl+C`/`X`/`V`/`D`. 그룹을 복사하면 자손과 그 사이 연결까지 담긴다. 같은 레이어에선 붙일 때마다 20씩 비켜 놓고, **다른 레이어에 붙이면 같은 자리**(레이어를 따라 겹쳐 그리기). 잘라 낸 것은 첫 붙여넣기를 제자리에.
- **정렬·분배**: 패널 "N개 선택" 섹션에서 왼쪽/가로 가운데/오른쪽, 위/세로 가운데/아래, 가로·세로 고르게(3개 이상).
- `Delete`는 묶음 전체를 지운다.

## 결정
- 선택 모델은 `sel`(주 선택, 속성 패널) + `multi`(함께 고른 노드)로 나눴다. 기존 코드가 `sel` 하나를 전제로 하므로 깨지지 않는다. 스토어 `set`에 `sel`이나 `layer`가 들어오면 `multi`를 비우는 불변식을 둬서, 묶음은 늘 한 레이어 안에만 있게 했다.
- **앵커 스냅은 한 요소를 끌 때만** 동작한다. 묶음을 끌 때 여러 요소가 각자 다른 아래 요소에 붙으면 결과를 예측하기 어렵기 때문이다.
- 클립보드는 앱 안에만 둔다(시스템 클립보드 아님). 레이어 간 관계(links)는 복사하지 않는다. 비켜 붙인 사본이 원본의 호스트를 가리키면 오해를 부르기 때문이다. 필요하면 붙인 뒤 앵커 스냅으로 다시 잇는다.
- 그룹과 그 자손이 함께 골라지면 그룹만 움직인다(`topLevel`). 그렇게 해야 자손이 두 번 움직이지 않는다.

## 파일
- `src/app/core/selection.ts`(+test 14): `topLevel`·`nodesInRect`·`moveMany`·`deleteMany`·`copyNodes`·`pasteClip`·`alignNodes`·`distributeNodes`
- `src/app/core/keymap.ts`: selectAll·copy·cut·paste·duplicate·nudge*
- `src/app/store/editor.ts`: `multi`, `selectNodes`, `toggleNode`, `selectedNodes()`
- `src/app/ui/selectionActions.ts`(새 파일), `Canvas.tsx`(Ctrl+클릭·묶음 끌기·사각형), `LayerScene.tsx`(묶음 강조), `Panel.tsx`(MultiSection), `App.tsx`(키)
- `src/scripts/e2e.mjs`: multi-select 묶음 12항목

## 검증
- `npm run build`(tsc+vite) 경고 0 · vitest **100** 통과(+15) · release build 경고 0
- e2e **62 PASS**(50 + 12), 두 번 연속 `RESULT=OK`

## 다음
- 사용자 수동 확인 결과 반영(데브로그 06의 5항목)
- 백로그: 최근 파일·자동 저장, 단계 순서 바꾸기, 어긋남 경고·앵커에 정렬, 영어 UI 사전
