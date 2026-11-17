// 웹판(archy.ondolworks.com) 정적 사이트 파일 — 웹 빌드(`npm run build:web`)만 쓴다. 순수 문자열이라 vitest 로 잰다.
// W1 은 앱 한 장(/) + 404 · _headers(CSP·캐시) · robots · sitemap. 언어별 랜딩·예제 페이지는 W2.

export const SITE_URL = "https://archy.ondolworks.com";
export const THEME_COLOR = "#F7F6F2";

/** 앱이 쓰는 것만 연다 — 스크립트는 자기 출처만, 이미지 내보내기(SVG→PNG)는 blob:, 스타일 속성(SVG 아이콘) 때문에 style 'unsafe-inline' */
export const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join("; ");

/** Cloudflare Pages `_headers`. 같은 경로에 Cache-Control 이 두 규칙에서 겹치면 값이 이어 붙으므로(no-cache, no-cache)
 *  `/*` 에는 캐시를 넣지 않고 경로별로 한 번씩만. */
export function headersFile(): string {
  return [
    "/*",
    `  Content-Security-Policy: ${CSP}`,
    "  X-Content-Type-Options: nosniff",
    "  Referrer-Policy: strict-origin-when-cross-origin",
    "  Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=()",
    "",
    "/",
    "  Cache-Control: no-cache",
    "",
    "/index.html",
    "  Cache-Control: no-cache",
    "",
    "/assets/*",
    "  Cache-Control: public, max-age=31536000, immutable",
    "",
  ].join("\n");
}

export function robotsTxt(): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`;
}

export function sitemapXml(): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    `  <url><loc>${SITE_URL}/</loc></url>`,
    "</urlset>",
    "",
  ].join("\n");
}

const TITLE = "Archyscape — 레이어로 쌓아 그리는 인프라 구성도";
const DESC =
  "건물·랙·서버·가상화·서비스를 같은 자리에 레이어로 겹쳐 그리는 온프레미스 인프라 구성도 도구. 영향 분석·흐름 재생·이미지/HTML/AI 내보내기. 설치·가입 없이 브라우저에서, 파일은 내 PC 밖으로 나가지 않습니다.";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Vite 가 만든 index.html 에 제목·설명·canonical·og·noscript 를 넣는다 */
export function renderIndex(html: string): string {
  const head = [
    `<meta name="description" content="${esc(DESC)}" />`,
    `<link rel="canonical" href="${SITE_URL}/" />`,
    `<meta name="theme-color" content="${THEME_COLOR}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="Ondol Works" />`,
    `<meta property="og:title" content="${esc(TITLE)}" />`,
    `<meta property="og:description" content="${esc(DESC)}" />`,
    `<meta property="og:url" content="${SITE_URL}/" />`,
    `<link rel="icon" href="/favicon.svg" type="image/svg+xml" />`,
  ].join("\n    ");
  const out = html
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(TITLE)}</title>\n    ${head}`)
    .replace('<div id="root"></div>', `<div id="root"></div>\n    <noscript><p>${esc(DESC)}</p><p>JavaScript 를 켜야 쓸 수 있어요.</p></noscript>`);
  if (out === html) throw new Error("site: index.html 틀이 바뀌었다(<title>·#root 를 찾지 못함)");
  return out;
}

export function render404(): string {
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex" />
<title>404 — Archyscape</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:${THEME_COLOR};color:#2b2620;font:16px/1.6 system-ui,sans-serif}a{color:#b9441a}</style>
</head>
<body><main><h1>404</h1><p>없는 페이지예요 · Page not found</p><p><a href="/">Archyscape 열기 · Open Archyscape</a></p></main></body>
</html>
`;
}
