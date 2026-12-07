# 2026-12-07-01 Store 제출 준비 — 무료 결정 · 패키지 안 접속 실행 확인 · 제출용 MSIX

- **가격: 무료**(2026-12-07 사용자 결정, 체험판·앱 내 구매 없음) — `store-listing.md` 머리에 기록.
- 리스팅에 v0.4.0 **평면 계층도 내보내기** 반영(ko·en 설명 "나누고 넘깁니다" 문단 + 기능 목록). 스크린샷은 v0.3.0 그대로(4장 구성 유지).
- **패키지 안 접속 실행 확인** — 그동안 "아직 못 본 것"이던 항목. v0.4.0 릴리스 exe 새로 빌드 → `pack-msix.ps1 -Register` → `Invoke-CommandInDesktopPackage` 로 시험 문서(`packaging/build/launch-test.archyscape`, 로컬 전용: SSH `127.0.0.1`·RDP `192.0.2.1`·웹 `example.com`)를 열고 사용자가 더블클릭 → **셋 다 창이 뜸**(wt 새 탭 Connection refused · mstsc · 브라우저). 상대 서버 없이 "띄우는지"만 보는 순서를 `microsoft-store.md` "접속 실행 확인"에 남김. 시험 등록은 지움.
- Partner Center 예약값(사용자): Identity `SlnU.Archyscape` · Publisher `CN=1398342C-A2D7-4B4A-BFE2-34D8CCFD7FBA` · 표시 이름 `SlnU` · Store ID `9NW4N2G73L2X` → `microsoft-store.md` 에 기록, 제출용 `packaging/build/Archyscape_0.4.0_x64.msix`(미서명, 1.78MB, SHA256 `3329B538…EF8005`) 생성.
- 코드 변경 없음 → `npx tauri build --no-bundle` 성공(경고 0)으로 갈음, 테스트 해당없음.
