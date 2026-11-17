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

## 빌드 산출물(`web-dist/`)

- `index.html` — 제목·설명·canonical·og·noscript 를 넣은 앱 한 장(`app/platform/site.ts` `renderIndex`)
- `_headers` — 모든 경로 CSP(스크립트 자기 출처만, 이미지 내보내기용 `blob:`)·nosniff·Referrer/Permissions-Policy. `Cache-Control` 은 `/`·`/index.html` no-cache, `/assets/*` 1년 immutable — **경로마다 한 번만**(겹치면 Pages 가 값을 이어 붙인다)
- `404.html`·`robots.txt`·`sitemap.xml`·`favicon.svg`(packaging/icon.svg)·`favicon-32.png`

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

- `npm run build:web` 경고 0 → `npm run e2e:web` (정적 서버가 `_headers` 를 Pages 처럼 적용, 헤드리스 Edge, 가짜 파일 피커) — CSP 위반·콘솔 오류 0 까지 본다
- 데스크톱 회귀: `npm run build` + `npx tauri build --no-bundle` + `npm run e2e`
