# 웹판 배포 — archy.ondolworks.com (Cloudflare Pages)

데스크톱 앱과 같은 코드. 브라우저에서는 `inTauri()` 가 거짓이라 `platform/` 의 브라우저 경로를 탄다.

## Pages 프로젝트 설정 (대시보드, 1회)

| 항목 | 값 |
|---|---|
| Git 저장소 | `slnu21/Archyscape`, 브랜치 `main` (push 마다 자동 배포) |
| Root directory | `src` |
| Build command | `npm ci && npm run build:web` |
| Build output | `web-dist` |
| 환경 변수 | `NODE_VERSION=24` |
| 사용자 지정 도메인 | `archy.ondolworks.com` (같은 Cloudflare 계정 DNS 라 CNAME 자동) |

빌드는 저장소 루트의 `AGENT-GUIDE.md` 를 `?raw` 로 읽는다 — Pages 는 저장소 전체를 받으므로 문제없다.

## 빌드 산출물(`web-dist/`) — 문자열은 `app/platform/site.ts`(+ 글 `siteCopy.ts`, 그림 `sitePreview.ts`)

| 경로 | 내용 |
|---|---|
| `/` | 언어 고르기 — `lang-redirect.js` 가 앱에서 고른 언어(localStorage `archyscape:prefs.json`) → 브라우저 언어로 `/ko/`·`/en/` 이동. 스크립트 없으면 링크 |
| `/ko/`·`/en/` | 앱(첫 화면) + 스크롤 아래 소개 본문(`#about`, 광고 칸 1) + 예제 카드. `<html data-page-lang>` 이 화면 언어를 정한다(`platform/page.ts`). 폰 폭(≤760px)은 "편집은 PC" 안내 |
| `/<lang>/examples/<id>/` | 예시 8종(three-tier·dr-pair·rack-42u·net-separation·firewall-ha·vmware-cluster·backup·server-room, `core/examples.ts`) — 실행 스크립트 없는 글·레이어별 인라인 SVG·**이 구성의 포인트**·레이어 목록·흐름·쓰임새·광고 칸 1·"이 예시로 시작"(`/<lang>/?example=<id>`, 앱이 예제 청크를 그때만 받아 열고 주소에서 지움) |
| 검색 메타 | 제목·h1·설명은 **검색어 모양**(`siteCopy.ts` `title`·`desc`, 브랜드는 ` \| Archyscape` 접미사). 앱 페이지 JSON-LD `WebApplication`, 예시 `TechArticle`+`BreadcrumbList`(데이터 블록이라 CSP 무관). og/twitter 카드 그림 `/og.png` = `packaging/og/og.png`(1200×630, `og.html` 을 헤드리스 Edge 로 찍음 — 방법은 파일 머리). hreflang x-default: 앱 `/`, 예시 영어판. 페이지 URL 은 바꾸지 않는다(리다이렉트 장치 없음) |
| `_headers` | 모든 경로 CSP(스크립트 자기 출처만, 이미지 내보내기용 `blob:`)·nosniff·Referrer/Permissions-Policy. `Cache-Control` 은 `/`·`/index.html`·`/ko/*`·`/en/*`·`/site.css`·`/lang-redirect.js` no-cache, `/assets/*` 1년 immutable — **경로마다 한 번만**(겹치면 Pages 가 값을 이어 붙인다) |
| 바닥글 | 허브 링크 · 문의/Contact(`mailto:archy@ondolworks.com`, 제목 `[Archyscape] …` — `platform/contact.ts`, Cloudflare 이메일 라우팅) · 다른 언어 · 형제 앱 |
| 기타 | `sitemap.xml`(18 URL, hreflang 짝 + x-default)·`robots.txt`·`404.html`·`site.css`·`favicon.svg`(packaging/icon.svg)·`favicon-32.png` |

광고 칸(`.ad-slot`)은 지금 자체 광고(README.md 웹 카드). 애드센스 승인 뒤 이 칸만 바꾼다. 편집 화면에는 광고를 넣지 않는다.

## 라이브 연결 뒤 할 일

1. 라이브 확인: `/`·`/ko/`·`/en/examples/dr-pair/` 200, `_headers` 의 CSP·캐시
2. static-kit `catalog.ts` 의 `archyscape-web` 를 `soon` → `live`, ondolworks·pulsar-timer 재 vendoring
3. Search Console·네이버 서치어드바이저에 사이트 추가 + `sitemap.xml` 제출

## 웹판에서 되는 것 / 안 되는 것

| 기능 | 웹판 |
|---|---|
| 편집·분해도·영향 분석·흐름 재생·CSV 가져오기 | 그대로 |
| 열기·저장 | 크롬·엣지: File System Access API 로 **그 자리에 저장**(경로 `web:<n>/<이름>`, 탭 메모리에만). 그 밖: 파일 선택 + 다운로드 |
| 밖에서 고친 파일 다시 불러오기 | 크롬·엣지에서 이 탭에서 연 파일만(고친 시각 2.5초마다) |
| 복구본·최근 설정·내 개체 라이브러리 | localStorage (`archyscape:*`) |
| 내보내기(이미지·뷰어·Markdown·JSON·에이전트 매뉴얼·CLI) | 다운로드. PNG 클립보드 복사도 됨 |
| 접속 | 웹 관리 화면 = 새 탭(`core/endpoints.webUrl`, Rust 와 같은 규칙). SSH·RDP·VNC = 앱 전용 알림 |
| 상세 파일(연결 파일)·최근 파일·파일 연결로 열기 | 데스크톱 전용 |

## 검증

- `npm run build:web` 경고 0 → `npm run e2e:web` (정적 서버가 `_headers`·`/ko/`→`ko/index.html` 을 Pages 처럼 적용, 헤드리스 Edge, 가짜 파일 피커, 폰 폭 390) — CSP 위반·콘솔 오류 0 까지 본다
- 데스크톱 회귀: `npm run build` + `npx tauri build --no-bundle` + `npm run e2e`
