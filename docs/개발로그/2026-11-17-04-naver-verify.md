# 2026-11-17 (04) naver-verify — 네이버 서치어드바이저 소유 확인 파일

- `site.ts` `SITE_VERIFICATION_FILES` 에 `naver44daeca2114fd895d55396a17fc580fa.html` — 웹 빌드 플러그인이 web-dist 루트에 낸다(데스크톱 빌드에는 안 들어감). 이름·내용 짝 단위 테스트.
- Pages 는 `.html` 을 확장자 없는 주소로 308 하지만 이동 뒤 내용이 같다(timer·md 와 같은 방식으로 통과).
- 검증: site.test 18 · build:web 경고 0
