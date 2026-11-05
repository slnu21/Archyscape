# 2026-11-05-06 image-export — 레이어·분해도를 SVG/PNG 로(파워포인트용)

## 무엇을
- 내보내기 창에 **이미지 (PNG·SVG)** 탭을 추가했다.
  - 대상: 레이어 하나 또는 분해도(전체 레이어). 미리보기를 보면서 고른다.
  - 흰 배경 / 투명.
  - **PNG 복사**: 클립보드로 복사해 파워포인트에 Ctrl+V.
  - **PNG 저장…**(2배 해상도) · **SVG 저장…**
- 늘 **밝은 테마**로 내보낸다. 다크 모드 화면도 깜빡임 없이 그대로다(같은 프레임 안에서 `data-theme` 를 잠깐 바꿨다 되돌림).
- 홀로 서는 SVG: 계산된 스타일을 인라인하고, class·data-·CSS 변수는 없앤다. 참조하는 아이콘 심볼·화살표 마커를 `<defs>` 에 담는다.
- **파워포인트 호환**: 실제 파워포인트(COM)에 SVG 를 넣고 슬라이드를 PNG 로 뽑아 확인했다.
  - 레이어 그림: 그대로 나온다.
  - 분해도: 처음엔 글자 테두리(`paint-order: stroke`)를 파워포인트가 무시해서, 흰 테두리가 글자를 덮어 읽을 수 없었다. 내보낼 때 "테두리만 그린 사본(뒤) + 채움만 원본(앞)" 두 겹으로 나눠 고쳤다.
- PNG 파일 쓰기: Rust `write_binary_file`(base64 → 바이트, 의존성 없이 직접 디코더 작성, 원자적 쓰기).

## 리팩터
- `Explode` 의 그리기를 `ExplodeScene`(상태 표시는 flags 로만)으로 떼어 편집 화면과 내보내기가 함께 쓴다.
- 분해도 viewBox 계산을 `core/bounds.ts`(`explodeBounds`)로 옮겼다.

## 파일
- core: `bounds.ts`(+test), `svgtext.ts`(+test: CSS 변수 풀기·참조 id), `filename.ts`(`imageFileName`+test)
- ui: `svgSnapshot.ts`·`ImagePanel.tsx`(새 파일), `ExportModal.tsx`, `Explode.tsx`, `fileActions.ts`(`exportImage`), `styles.css`
- platform: `docio.ts`(`exportData`)
- Rust: `fileio.rs`(`decode_base64`·`write_bytes_atomic` +test 2), `lib.rs`
- e2e: image-export 묶음 11항목. 다크 모드 에뮬레이션에서도 밝게, 홀로 서는 SVG, PNG 2배, 분해도, 테두리 글자 두 겹, 클립보드 복사, 바이너리 쓰기를 본다.

## 검증
- build 경고 0 · vitest **133** · cargo test **9** · clippy 0 · release build 경고 0
- e2e **100 PASS**
- 화면 캡처: 미리보기 창, PNG 결과, Edge 로 SVG 단독 렌더, **파워포인트 슬라이드 렌더**(레이어·분해도)

## 함정
- `npx prettier` 는 이 프로젝트 도구가 아니다(설정 없음 → 80열로 바꿔 버림). 쓰지 말 것. 손으로 저장소 스타일에 맞춘다.