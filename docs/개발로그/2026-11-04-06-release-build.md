# (06) 릴리스 빌드 — NSIS 설치 파일, .archyscape 파일 연결, NOTICES

- 날짜: 2026-11-04 (밤샘 6단계 — 아침 필수 범위 마지막)
- 브랜치: `develop-release-build` · Atlas #40

## 배경

아침에 바로 설치해 쓸 수 있게 설치 파일을 만든다. 태그·GitHub 릴리스는 하지 않는다(사용자 승인 범위 밖).

## 변경

- `tauri.conf.json` — `bundle.active=true`, NSIS(사용자 단위 설치, 한국어·영어), 게시자·설명·분류, **파일 연결 `.archyscape`**(Editor, application/json) — 더블클릭하면 `initial_file` 경로로 열린다.
- `THIRD-PARTY-NOTICES.md` — 런타임 번들(react·react-dom·scheduler·zustand·@tauri-apps/api·plugin-dialog)과 Rust 직접 의존(tauri·plugin-dialog·serde·serde_json), 아이콘 출처. Rust 간접 의존 전체 목록은 공개 전 생성(백로그).
- `README.md` — 시작하기(설치·예제·로컬 파일)와 "하고 싶은 것 → 방법" 표, 영어 요약.
- 로컬 `release/`(gitignore) — 설치 파일, 단일 실행 파일, 예제 문서 복사본.

## 검증

- `npx tauri build` → 경고 0, `D:/build/archyscape/release/bundle/nsis/Archyscape_0.1.0_x64-setup.exe` (1.22 MiB), exe 3.4 MB
- 번들 정보가 들어간 exe 로 `node scripts/e2e.mjs` → 37 PASS · `RESULT=OK`
- 설치 파일 실행·파일 연결은 **수동 확인 항목**(사용자 PC 레지스트리를 바꾸므로 밤새 자동으로 설치하지 않음)

## 수동 확인 항목 (아침)

1. 설치 파일 실행 → 시작 메뉴 "Archyscape" → 예제 문서가 열린다.
2. 파일 ▾ → 열기… / 다른 이름으로 저장… 대화상자(네이티브 — e2e 로 못 누름).
3. 고친 뒤 창 닫기 → "저장하지 않은 변경" 확인 대화상자.
4. 탐색기에서 `.archyscape` 더블클릭 → 그 문서로 열린다.
5. 다크 모드(Windows 설정)에서 색 대비.

## 결정·함정

- 설치 모드 `currentUser` — 관리자 권한 없이 설치(사내 PC 고려).
- 앱이 이미 떠 있을 때 다른 문서를 더블클릭하면 새 창(프로세스)이 하나 더 뜬다 — 단일 인스턴스는 새 의존성이라 백로그.

## 비목표

- 태그·GitHub 릴리스·MS Store(MSIX) — 확인 게이트.
