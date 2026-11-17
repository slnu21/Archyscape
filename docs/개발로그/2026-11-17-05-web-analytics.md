# 2026-11-17 (05) web-analytics — Cloudflare Web Analytics 비콘 허용

- 라이브 확인에서 Pages 가 끼워 넣는 비콘(static.cloudflareinsights.com)이 CSP 에 막혀 콘솔 오류·통계 0. 사용자 결정: 끄지 않고 허용(수익 판단에 방문 통계 필요).
- `site.ts` `CF_ANALYTICS` → `script-src 'self' https://static.cloudflareinsights.com` · `connect-src 'self' https://cloudflareinsights.com`. 인라인·eval 은 여전히 금지.
- 소개 본문 '파일은 내 PC 에만'에 '방문 수만 쿠키 없는 Cloudflare Web Analytics 로' 한 문장(ko/en). 처리방침은 허브(ondolworks.com/ko/privacy/) '방문 통계' 절.
- 같은 날 허브·md 웹도 같은 결정 반영.
- 검증: vitest 391 · build:web 경고 0 · e2e:web 33/33
