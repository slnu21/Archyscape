// 웹판(archy.ondolworks.com) 정적 사이트 파일 — 웹 빌드(`npm run build:web`)만 쓴다. 순수 문자열이라 vitest 로 잰다.
// 페이지: / (언어 고르기) · /ko/ · /en/ (앱 + 스크롤 아래 소개) · /<lang>/examples/<id>/ (예제마다 다른 글 + 그림 + 열기)
// 그리고 404 · _headers(CSP·캐시) · robots · sitemap(hreflang) · site.css · lang-redirect.js
// 검색: 제목·h1·설명은 사람들이 검색창에 치는 말로(브랜드는 접미사), 페이지마다 JSON-LD·og/twitter 카드(og.png 1200×630).

import { EXAMPLE_IDS, exampleDoc } from "../core/examples";
import type { ArchyDoc } from "../core/types";
import { CONTACT_EMAIL, contactMailto } from "./contact";
import { APP_COPY, EXAMPLE_COPY, EXAMPLE_UI, type SiteLang } from "./siteCopy";
import { LAYER_COLOR, previewSvg } from "./sitePreview";

export type { SiteLang };
export const SITE_URL = "https://archy.ondolworks.com";
export const HUB_URL = "https://ondolworks.com";
export const THEME_COLOR = "#F7F6F2";
export const LANGS: SiteLang[] = ["ko", "en"];
export const BRAND = "Archyscape";
/** 검색 결과·공유 카드 그림 — packaging/og/og.png(앱 실제 화면 + 제목). 웹 빌드가 루트 /og.png 로 낸다 */
export const OG_IMAGE = { path: "/og.png", width: 1200, height: 630 } as const;
/** 검색 결과 제목 = 검색어 모양 제목 + 브랜드 접미사 */
export const withBrand = (t: string) => `${t} | ${BRAND}`;

/** 검색 엔진 소유 확인 파일(루트에 그대로) — 네이버 서치어드바이저 HTML 파일 방식 */
export const SITE_VERIFICATION_FILES: Record<string, string> = {
  "naver44daeca2114fd895d55396a17fc580fa.html": "naver-site-verification: naver44daeca2114fd895d55396a17fc580fa.html",
};

/** Cloudflare Web Analytics(쿠키 없는 방문 통계) — Pages 가 비콘을 끼워 넣는다. 2026-11-17 사용자 결정으로 허용(허브 처리방침 "방문 통계") */
export const CF_ANALYTICS = { script: "https://static.cloudflareinsights.com", connect: "https://cloudflareinsights.com" } as const;

/** 앱이 쓰는 것만 연다 — 스크립트는 자기 출처 + 분석 비콘만, 이미지 내보내기(SVG→PNG)는 blob:, 스타일 속성(SVG 아이콘) 때문에 style 'unsafe-inline' */
export const CSP = [
  "default-src 'self'",
  `script-src 'self' ${CF_ANALYTICS.script}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self' ${CF_ANALYTICS.connect}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join("; ");

// ── 경로 ──
export const appPath = (lang: SiteLang) => `/${lang}/`;
export const examplePath = (lang: SiteLang, id: string) => `/${lang}/examples/${id}/`;
/** 빌드 산출 파일 이름 */
export const fileOf = (path: string) => `${path.replace(/^\//, "")}index.html`;
export const allPaths = () => LANGS.flatMap((l) => [appPath(l), ...EXAMPLE_IDS.map((id) => examplePath(l, id))]);

/** 페이지 = 앱("app") 또는 예시 id */
export type PageId = "app" | string;
export interface PageMeta {
  lang: SiteLang;
  page: PageId;
  /** <title> — 브랜드 접미사까지 */
  title: string;
  desc: string;
  path: string;
  /** 같은 페이지의 다른 언어 경로 */
  alt: (l: SiteLang) => string;
  /** hreflang x-default — 앱은 언어 고르기(/), 예시는 영어판 */
  xDefault: string;
}

/** 페이지 하나의 검색용 메타 — 렌더와 테스트(제목·설명·canonical 유일성)가 같은 값을 본다 */
export function pageMeta(lang: SiteLang, page: PageId): PageMeta {
  if (page === "app") {
    const c = APP_COPY[lang];
    return { lang, page, title: withBrand(c.title), desc: c.desc, path: appPath(lang), alt: appPath, xDefault: "/" };
  }
  const c = EXAMPLE_COPY[page][lang];
  const alt = (l: SiteLang) => examplePath(l, page);
  return { lang, page, title: withBrand(c.title), desc: c.desc, path: alt(lang), alt, xDefault: alt("en") };
}
export const allPages = (): PageMeta[] => LANGS.flatMap((l) => [pageMeta(l, "app"), ...EXAMPLE_IDS.map((id) => pageMeta(l, id))]);

/** Cloudflare Pages `_headers`. 같은 경로에 Cache-Control 이 두 규칙에서 겹치면 값이 이어 붙으므로(no-cache, no-cache)
 *  `/*` 에는 캐시를 넣지 않고 경로별로 한 번씩만(`/ko/*` 는 `/ko/` 도 덮는다). */
export function headersFile(): string {
  const noCache = ["/", "/index.html", ...LANGS.map((l) => `/${l}/*`), "/site.css", "/lang-redirect.js"];
  return [
    "/*",
    `  Content-Security-Policy: ${CSP}`,
    "  X-Content-Type-Options: nosniff",
    "  Referrer-Policy: strict-origin-when-cross-origin",
    "  Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=()",
    "",
    ...noCache.flatMap((p) => [p, "  Cache-Control: no-cache", ""]),
    "/assets/*",
    "  Cache-Control: public, max-age=31536000, immutable",
    "",
  ].join("\n");
}

export function robotsTxt(): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`;
}

/** 언어 짝(hreflang)까지 — 같은 페이지의 ko/en 을 서로 알린다 */
export function sitemapXml(): string {
  const urls = allPages().map((m) =>
    [
      "  <url>",
      `    <loc>${SITE_URL}${m.path}</loc>`,
      ...LANGS.map((a) => `    <xhtml:link rel="alternate" hreflang="${a}" href="${SITE_URL}${m.alt(a)}"/>`),
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE_URL}${m.xDefault}"/>`,
      "  </url>",
    ].join("\n"),
  );
  return ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">', ...urls, "</urlset>", ""].join("\n");
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** 글 안의 `코드` 는 <code>, **굵게** 는 <strong> */
const inline = (s: string) =>
  esc(s)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");

const AUTHOR = { "@type": "Person", name: "slnu21 (SlnU)" } as const;
const PUBLISHER = { "@type": "Organization", name: "Ondol Works", url: HUB_URL } as const;
const appUrl = (lang: SiteLang) => `${SITE_URL}${appPath(lang)}`;

/** JSON 데이터 블록 — 실행되지 않으므로 CSP(script-src 'self')에 걸리지 않는다. `<` 는 \u003c 로(블록 탈출 방지) */
export const ldScript = (data: object) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;

/** 앱 페이지 — WebApplication */
export function appJsonLd(lang: SiteLang): object {
  const m = pageMeta(lang, "app");
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: BRAND,
    alternateName: APP_COPY[lang].h1,
    url: appUrl(lang),
    description: m.desc,
    inLanguage: lang,
    applicationCategory: "DesignApplication",
    operatingSystem: "Any (web browser)",
    browserRequirements: "Requires JavaScript. Chrome or Edge recommended for saving files in place.",
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    image: `${SITE_URL}${OG_IMAGE.path}`,
    author: AUTHOR,
    publisher: PUBLISHER,
  };
}

/** 예시 페이지 — 설명 글(TechArticle) + 이동 경로(BreadcrumbList) */
export function exampleJsonLd(lang: SiteLang, id: string): object {
  const m = pageMeta(lang, id);
  const c = EXAMPLE_COPY[id][lang];
  const url = `${SITE_URL}${m.path}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "TechArticle",
        "@id": `${url}#article`,
        headline: c.h1,
        name: m.title,
        description: m.desc,
        url,
        mainEntityOfPage: url,
        inLanguage: lang,
        image: `${SITE_URL}${OG_IMAGE.path}`,
        isAccessibleForFree: true,
        author: AUTHOR,
        publisher: PUBLISHER,
        isPartOf: { "@type": "WebSite", name: BRAND, url: `${SITE_URL}/` },
        about: { "@type": "WebApplication", name: BRAND, url: appUrl(lang) },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: BRAND, item: appUrl(lang) },
          { "@type": "ListItem", position: 2, name: EXAMPLE_UI[lang].crumb, item: `${appUrl(lang)}#examples` },
          { "@type": "ListItem", position: 3, name: c.h1, item: url },
        ],
      },
    ],
  };
}

function headMeta(m: PageMeta, o: { ogType: "website" | "article"; ld: object }): string {
  const img = `${SITE_URL}${OG_IMAGE.path}`;
  return [
    `<title>${esc(m.title)}</title>`,
    `<meta name="description" content="${esc(m.desc)}" />`,
    `<link rel="canonical" href="${SITE_URL}${m.path}" />`,
    ...LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${SITE_URL}${m.alt(l)}" />`),
    `<link rel="alternate" hreflang="x-default" href="${SITE_URL}${m.xDefault}" />`,
    `<meta name="theme-color" content="${THEME_COLOR}" />`,
    `<meta property="og:type" content="${o.ogType}" />`,
    `<meta property="og:site_name" content="${BRAND}" />`,
    `<meta property="og:locale" content="${m.lang === "ko" ? "ko_KR" : "en_US"}" />`,
    `<meta property="og:locale:alternate" content="${m.lang === "ko" ? "en_US" : "ko_KR"}" />`,
    `<meta property="og:title" content="${esc(m.title)}" />`,
    `<meta property="og:description" content="${esc(m.desc)}" />`,
    `<meta property="og:url" content="${SITE_URL}${m.path}" />`,
    `<meta property="og:image" content="${img}" />`,
    `<meta property="og:image:width" content="${OG_IMAGE.width}" />`,
    `<meta property="og:image:height" content="${OG_IMAGE.height}" />`,
    `<meta property="og:image:alt" content="${esc(APP_COPY[m.lang].ogAlt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(m.title)}" />`,
    `<meta name="twitter:description" content="${esc(m.desc)}" />`,
    `<meta name="twitter:image" content="${img}" />`,
    `<link rel="icon" href="/favicon.svg" type="image/svg+xml" />`,
    `<link rel="stylesheet" href="/site.css" />`,
    ldScript(o.ld),
  ].join("\n    ");
}

/** 광고 자리 — 지금은 자체 광고(Ondol Works 다른 도구). 애드센스 승인 뒤 이 칸만 바꾼다 */
function houseCard(lang: SiteLang): string {
  const c = APP_COPY[lang];
  return `<aside class="ad-slot" aria-label="${esc(c.houseLabel)}"><span class="ad-label">${esc(c.houseLabel)}</span><a class="house" href="https://md.ondolworks.com/${lang}/"><b>${esc(c.houseTitle)}</b><span>${esc(c.houseDesc)}</span><em>md.ondolworks.com →</em></a></aside>`;
}

function exampleCards(lang: SiteLang, except?: string): string {
  const items = EXAMPLE_IDS.filter((id) => id !== except).map((id) => {
    const c = EXAMPLE_COPY[id][lang];
    return `<li><a href="${examplePath(lang, id)}"><b>${esc(c.h1)}</b><span>${esc(c.lead)}</span></a></li>`;
  });
  return `<ul class="ex-cards">${items.join("")}</ul>`;
}

function footer(lang: SiteLang, alt: string): string {
  const c = APP_COPY[lang];
  const other = LANGS.find((l) => l !== lang)!;
  const contact = `<a class="contact" href="${esc(contactMailto(c.contact))}" title="${CONTACT_EMAIL}">${esc(c.contact)}</a>`;
  return `<footer class="site-foot"><p><a href="${HUB_URL}/${lang}/">${esc(c.footer)}</a> · ${contact}</p><p><a href="${alt}" hreflang="${other}" lang="${other}">${esc(APP_COPY[other].langName)}</a> · <a href="https://timer.ondolworks.com/${lang}/">Pulsar Timer</a> · <a href="https://md.ondolworks.com/${lang}/">README.md</a></p></footer>`;
}

/** 앱 페이지(/ko/·/en/) — Vite 가 만든 index.html 을 틀로. 앱은 첫 화면, 소개는 스크롤 아래 본문(검색에 보이는 글). */
export function renderAppPage(tpl: string, lang: SiteLang): string {
  const c = APP_COPY[lang];
  const ui = EXAMPLE_UI[lang];
  const other = LANGS.find((l) => l !== lang)!;
  const sections = c.sections
    .map((s, i) => {
      const body = (s.p ?? []).map((p) => `<p>${inline(p)}</p>`).join("") + (s.li ? `<ol>${s.li.map((x) => `<li>${inline(x)}</li>`).join("")}</ol>` : "");
      return `<section><h2>${esc(s.h)}</h2>${body}</section>${i === 1 ? houseCard(lang) : ""}`;
    })
    .join("");
  const about = `<div class="site-wrap"><main id="about" class="site-body"><h1>${esc(c.h1)}</h1><p class="lead">${inline(c.lead)}</p>${sections}<section id="examples"><h2>${esc(c.examplesH)}</h2>${exampleCards(lang)}<p><a href="${appPath(lang)}">${esc(ui.appLink)}</a></p></section></main>${footer(lang, appPath(other))}</div>`;
  const narrow = `<div class="narrow-note" role="note">${esc(c.narrow)} <a href="#about">${esc(c.narrowLink)}</a></div>`;
  const out = tpl
    .replace(/<html lang="[^"]*">/, `<html lang="${lang}" class="web" data-page-lang="${lang}">`)
    .replace(/<title>[^<]*<\/title>/, () => headMeta(pageMeta(lang, "app"), { ogType: "website", ld: appJsonLd(lang) }))
    .replace('<div id="root"></div>', `${narrow}\n    <div id="root"></div>\n    ${about}`);
  if (!out.includes("data-page-lang") || !out.includes('id="about"') || !out.includes("canonical")) throw new Error("site: index.html 틀이 바뀌었다(<html lang>·<title>·#root 를 찾지 못함)");
  return out;
}

/** 예제 페이지 — 스크립트 없는 정적 글. 그림은 빌드 때 만든 인라인 SVG. */
export function renderExamplePage(lang: SiteLang, id: string): string {
  const doc = exampleDoc(id, lang) as ArchyDoc;
  const c = EXAMPLE_COPY[id][lang];
  const ui = EXAMPLE_UI[lang];
  const other = LANGS.find((l) => l !== lang)!;
  const m = pageMeta(lang, id);
  const open = `<p class="cta"><a class="btn-open" href="${appPath(lang)}?example=${id}">${esc(ui.open)} →</a></p>`;
  const layers = [...doc.layers]
    .reverse()
    .map((l) => {
      const names = doc.nodes.filter((n) => n.layer === l.id).map((n) => esc(n.sub ? `${n.name} (${n.sub})` : n.name));
      return `<li><span class="dot" data-kind="${l.kind}"></span><b>L${doc.layers.indexOf(l)} · ${esc(l.name)}</b> — ${names.join(", ")}</li>`;
    })
    .join("");
  const byId = new Map(doc.nodes.map((n) => [n.id, n.name]));
  const flows = doc.scenarios
    .map((s) => `<h3>${esc(s.name)}</h3><ol>${s.steps.map((st) => `<li><b>${esc(byId.get(st.from) ?? st.from)} → ${esc(byId.get(st.to) ?? st.to)}</b> — ${esc(st.label)}</li>`).join("")}</ol>`)
    .join("");
  return `<!doctype html>
<html lang="${lang}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    ${headMeta(m, { ogType: "article", ld: exampleJsonLd(lang, id) })}
  </head>
  <body class="site">
    <header class="site-top"><nav aria-label="breadcrumb"><a href="${appPath(lang)}" class="brand">${esc(ui.back)}</a> <span class="crumb">/ <a href="${appPath(lang)}#examples">${esc(ui.crumb)}</a></span></nav></header>
    <main class="site-body">
      <h1>${esc(c.h1)}</h1>
      <p class="lead">${esc(c.lead)}</p>
      ${open}
      <figure>${previewSvg(doc, `${c.h1} — ${ui.preview}`)}<figcaption>${esc(ui.preview)}</figcaption></figure>
      ${c.paras.map((p) => `<p>${inline(p)}</p>`).join("\n      ")}
      <section class="points"><h2>${esc(ui.points)}</h2><ul>${c.points.map((p) => `<li>${inline(p)}</li>`).join("")}</ul></section>
      ${houseCard(lang)}
      <section><h2>${esc(ui.layers)}</h2><ul class="layers">${layers}</ul></section>
      <section><h2>${esc(ui.flow)}</h2>${flows}</section>
      <section><h2>${esc(ui.uses)}</h2><ul>${c.uses.map((u) => `<li>${esc(u)}</li>`).join("")}</ul></section>
      ${open}
      <section><h2>${esc(ui.others)}</h2>${exampleCards(lang, id)}</section>
    </main>
    ${footer(lang, examplePath(other, id))}
  </body>
</html>
`;
}

/** 루트(언어 고르기) 제목 — 두 언어 검색어를 함께 */
export const ROOT_TITLE = `${BRAND} — 서버·네트워크 구성도 그리기 · Server & network diagram tool`;

/** 루트 — 언어 고르기(스크립트가 저장된 언어·브라우저 언어로 바로 보낸다, 스크립트가 없으면 링크) */
export function renderRootPage(): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${esc(ROOT_TITLE)}</title>
    <meta name="description" content="${esc(APP_COPY.en.desc)}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="${BRAND}" />
    <meta property="og:title" content="${esc(ROOT_TITLE)}" />
    <meta property="og:description" content="${esc(APP_COPY.en.desc)}" />
    <meta property="og:url" content="${SITE_URL}/" />
    <meta property="og:image" content="${SITE_URL}${OG_IMAGE.path}" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="canonical" href="${SITE_URL}/" />
    ${LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${SITE_URL}${appPath(l)}" />`).join("\n    ")}
    <link rel="alternate" hreflang="x-default" href="${SITE_URL}/" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="stylesheet" href="/site.css" />
    <script src="/lang-redirect.js"></script>
  </head>
  <body class="site">
    <main class="site-body pick">
      <h1>Archyscape</h1>
      <p>서버·네트워크 구성도 그리기 · Draw server &amp; network diagrams</p>
      <p><a class="btn-open" href="${appPath("ko")}" lang="ko">한국어</a> <a class="btn-open" href="${appPath("en")}" lang="en">English</a></p>
    </main>
  </body>
</html>
`;
}

/** 앱에서 고른 언어(localStorage prefs.json) → 없으면 브라우저 언어 */
export function langRedirectJs(): string {
  return `(function () {
  var l = "";
  try { l = (JSON.parse(localStorage.getItem("archyscape:prefs.json") || "{}").lang) || ""; } catch (e) {}
  if (l !== "ko" && l !== "en") l = /^ko\\b/i.test((navigator.languages && navigator.languages[0]) || navigator.language || "") ? "ko" : "en";
  location.replace("/" + l + "/" + location.search);
})();
`;
}

export function render404(): string {
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex" />
<title>404 — Archyscape</title>
<link rel="stylesheet" href="/site.css" />
</head>
<body class="site"><main class="site-body pick"><h1>404</h1><p>없는 페이지예요 · Page not found</p><p><a href="/ko/">Archyscape (한국어)</a> · <a href="/en/">Archyscape (English)</a></p></main></body>
</html>
`;
}

/** 웹판 전용 CSS — 앱 페이지의 스크롤·폰 안내·소개 본문, 예제 페이지. 데스크톱 앱은 이 파일을 읽지 않는다. */
export function siteCss(): string {
  const dots = Object.entries(LAYER_COLOR)
    .map(([k, v]) => `.dot[data-kind="${k}"]{background:${v}}`)
    .join("");
  return `/* Archyscape 웹판 — site.ts 가 만든다 */
:root{--s-bg:${THEME_COLOR};--s-text:#2b2620;--s-muted:#6b6258;--s-line:#e4ded3;--s-card:#fffdf9;--s-brand:#b9441a}
@media (prefers-color-scheme:dark){:root{--s-bg:#1b1814;--s-text:#ece6dc;--s-muted:#a59a8c;--s-line:#3a332b;--s-card:#24201b;--s-brand:#ff8a50}}
html.web body{overflow:auto}
html.web #root{height:100vh;min-height:560px}
.narrow-note{display:none}
@media (max-width:760px){html.web .narrow-note{display:block;padding:10px 14px;background:#fff4d6;color:#5b4300;font-size:14px;line-height:1.5}html.web .narrow-note a{color:inherit;font-weight:700}}
.site-body,.site-foot{font:16px/1.75 "Pretendard","Malgun Gothic","Apple SD Gothic Neo",system-ui,sans-serif;color:var(--s-text)}
.site-wrap,body.site{background:var(--s-bg)}
body.site{margin:0;overflow:auto;height:auto}
.site-body{max-width:760px;margin:0 auto;padding:56px 20px 24px}
.site-body h1{font-size:30px;line-height:1.3;margin:0 0 12px;letter-spacing:-.3px}
.site-body h2{font-size:21px;margin:36px 0 8px}
.site-body h3{font-size:17px;margin:20px 0 6px}
.site-body .lead{font-size:18px;color:var(--s-muted)}
.site-body a{color:var(--s-brand)}
.site-body code{background:var(--s-card);border:1px solid var(--s-line);border-radius:5px;padding:0 5px;font-size:.92em}
.site-body ol,.site-body ul{padding-left:22px}
.site-body .ex-cards,.site-body .layers{padding-left:0}
.site-body figure{margin:24px 0}
.site-body figcaption{font-size:13px;color:var(--s-muted);text-align:center}
.preview{width:100%;height:auto;display:block}
.cta{margin:20px 0}
.btn-open{display:inline-block;background:var(--s-brand);color:#fff!important;text-decoration:none;font-weight:700;padding:10px 18px;border-radius:10px;margin:4px 6px 4px 0}
.ex-cards{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr));gap:12px}
.ex-cards a{display:block;height:100%;box-sizing:border-box;padding:14px 16px;background:var(--s-card);border:1px solid var(--s-line);border-radius:12px;text-decoration:none;color:var(--s-text)}
.ex-cards a:hover{border-color:var(--s-brand)}
.ex-cards b{display:block;margin-bottom:4px;color:var(--s-brand)}
.ex-cards span{font-size:14px;color:var(--s-muted)}
.layers{list-style:none;padding:0}
.layers li{margin:6px 0}
.dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:8px;vertical-align:middle}${dots}
.ad-slot{margin:32px auto;max-width:336px;min-height:250px;box-sizing:border-box;border:1px dashed var(--s-line);border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:8px}
.ad-label{font-size:11px;letter-spacing:.4px;color:var(--s-muted);text-transform:uppercase}
.house{flex:1;display:flex;flex-direction:column;gap:8px;justify-content:center;text-decoration:none;color:var(--s-text);background:var(--s-card);border-radius:10px;padding:18px}
.house b{font-size:18px;color:var(--s-brand)}
.house span{font-size:14px;color:var(--s-muted)}
.house em{font-style:normal;font-size:13px;color:var(--s-brand)}
.site-top{max-width:760px;margin:0 auto;padding:16px 20px 0;font:600 15px/1.4 system-ui,sans-serif}
.site-top a{color:var(--s-brand);text-decoration:none}
.site-top .crumb{color:var(--s-muted);font-weight:500}
.points li{margin:8px 0}
.site-foot{max-width:760px;margin:0 auto;padding:24px 20px 48px;border-top:1px solid var(--s-line);font-size:14px;color:var(--s-muted)}
.site-foot a{color:var(--s-muted)}
.pick{text-align:center;padding-top:20vh}
`;
}
