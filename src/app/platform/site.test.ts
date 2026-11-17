import { describe, expect, it } from "vitest";
import { EXAMPLE_IDS } from "../core/examples";
import { allPaths, appPath, CSP, SITE_VERIFICATION_FILES, examplePath, fileOf, headersFile, langRedirectJs, LANGS, render404, renderAppPage, renderExamplePage, renderRootPage, robotsTxt, siteCss, SITE_URL, sitemapXml } from "./site";
import { EXAMPLE_COPY } from "./siteCopy";

const TPL = `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Archyscape</title>
    <script type="module" crossorigin src="/assets/index-abc.js"></script>
    <link rel="stylesheet" crossorigin href="/assets/index-abc.css">
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`;

/** Pages 처럼 경로에 맞는 규칙의 값을 모은다(같은 이름은 ", " 로 이어 붙음) */
function headersFor(file: string, path: string): Record<string, string> {
  const h: Record<string, string> = {};
  let on = false;
  for (const line of file.split("\n")) {
    if (!line.trim()) continue;
    if (!line.startsWith(" ")) {
      const pat = line.trim();
      on = pat.endsWith("*") ? path.startsWith(pat.slice(0, -1)) : path === pat;
      continue;
    }
    if (!on) continue;
    const [k, ...v] = line.trim().split(": ");
    h[k] = h[k] ? `${h[k]}, ${v.join(": ")}` : v.join(": ");
  }
  return h;
}

const HANGUL = /[가-힣]/;
const textOf = (html: string) => html.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, " ");

describe("웹판 정적 사이트 — 헤더·사이트맵", () => {
  it("경로: 앱 2 + 예제 4×2, 파일 이름", () => {
    expect(allPaths()).toHaveLength(2 + EXAMPLE_IDS.length * 2);
    expect(fileOf(appPath("ko"))).toBe("ko/index.html");
    expect(fileOf(examplePath("en", "dr-pair"))).toBe("en/examples/dr-pair/index.html");
  });

  it("_headers — 모든 경로에 CSP, Cache-Control 은 경로마다 한 번만", () => {
    const f = headersFile();
    for (const p of ["/", "/index.html", "/ko/", "/en/examples/rack-42u/", "/assets/index-abc.js", "/404.html", "/site.css"]) {
      const h = headersFor(f, p);
      expect(h["Content-Security-Policy"], p).toBe(CSP);
      expect(((h["Cache-Control"] ?? "").match(/no-cache|max-age/g) ?? []).length, p).toBeLessThanOrEqual(1);
    }
    expect(headersFor(f, "/ko/")["Cache-Control"]).toBe("no-cache");
    expect(headersFor(f, "/assets/x.js")["Cache-Control"]).toBe("public, max-age=31536000, immutable");
  });

  it("CSP — 스크립트는 자기 출처만(인라인·eval 없음), PNG 내보내기용 blob:", () => {
    expect(CSP).toContain("script-src 'self' https://static.cloudflareinsights.com;");
    expect(CSP).toContain("connect-src 'self' https://cloudflareinsights.com;");
    expect(CSP).not.toMatch(/script-src[^;]*unsafe/);
    expect(CSP).toMatch(/img-src[^;]*blob:/);
  });

  it("sitemap — 모든 페이지 + 언어 짝, robots", () => {
    const x = sitemapXml();
    for (const p of allPaths()) expect(x).toContain(`<loc>${SITE_URL}${p}</loc>`);
    expect(x.match(/<url>/g)).toHaveLength(allPaths().length);
    expect(x).toContain(`hreflang="en" href="${SITE_URL}/en/examples/three-tier/"`);
    expect(robotsTxt()).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`);
  });
});

describe("웹판 정적 사이트 — 페이지", () => {
  for (const lang of LANGS) {
    it(`앱 페이지 ${lang} — 언어 표시·메타·소개 본문·예제 링크·광고 칸, 스크립트는 번들 하나`, () => {
      const html = renderAppPage(TPL, lang);
      expect(html).toContain(`<html lang="${lang}" class="web" data-page-lang="${lang}">`);
      expect(html).toContain(`<link rel="canonical" href="${SITE_URL}/${lang}/" />`);
      expect(html).toContain('hreflang="x-default"');
      expect(html).toContain('id="about"');
      expect(html).toContain('class="narrow-note"');
      expect(html.match(/class="ad-slot"/g)).toHaveLength(1);
      for (const id of EXAMPLE_IDS) expect(html).toContain(`href="/${lang}/examples/${id}/"`);
      expect(html.match(/<script/g)).toHaveLength(1);
      expect(html.indexOf('id="root"')).toBeLessThan(html.indexOf('id="about"'));
      if (lang === "en") expect(textOf(html.slice(html.indexOf("<body")))).not.toMatch(/[가-힣]{2}.*[가-힣]{2}.*[가-힣]{2}/);
    });
  }

  it("틀이 바뀌면 빌드를 멈춘다", () => {
    expect(() => renderAppPage("<html></html>", "ko")).toThrow();
  });

  for (const id of EXAMPLE_IDS)
    for (const lang of LANGS)
      it(`예제 ${id} ${lang} — 글·그림·열기 링크, 스크립트 없음`, () => {
        const html = renderExamplePage(lang, id);
        expect(html).toContain(`<h1>${EXAMPLE_COPY[id][lang].h1}</h1>`);
        expect(html).toContain(`href="/${lang}/?example=${id}"`);
        expect(html).toContain('<svg class="preview"');
        expect(html).toContain(`<link rel="canonical" href="${SITE_URL}/${lang}/examples/${id}/" />`);
        expect(html).not.toContain("<script");
        expect(html.match(/class="ad-slot"/g)).toHaveLength(1);
        if (lang === "en") expect(textOf(html)).not.toMatch(/[가-힣]{2}.*[가-힣]{2}.*[가-힣]{2}/s);
      });

  it("예제 글은 페이지마다 다르다(같은 문단을 찍어 내지 않음)", () => {
    for (const lang of LANGS) {
      const paras = EXAMPLE_IDS.flatMap((id) => EXAMPLE_COPY[id][lang].paras);
      expect(new Set(paras).size).toBe(paras.length);
      for (const id of EXAMPLE_IDS) expect(EXAMPLE_COPY[id][lang].paras.join("").length, `${id} ${lang}`).toBeGreaterThan(lang === "ko" ? 250 : 400);
    }
    for (const id of EXAMPLE_IDS) expect(JSON.stringify(EXAMPLE_COPY[id].en)).not.toMatch(HANGUL);
  });

  it("루트·404·리다이렉트 스크립트·CSS", () => {
    const root = renderRootPage();
    expect(root).toContain('<script src="/lang-redirect.js"></script>');
    expect(root).toContain('href="/ko/"');
    expect(root).not.toMatch(/<script>[^<]/);
    expect(langRedirectJs()).toContain("archyscape:prefs.json");
    expect(render404()).toContain('content="noindex"');
    expect(render404()).not.toContain("<script");
    expect(siteCss()).toContain("html.web body{overflow:auto}");
  });
});

describe("검색 엔진 소유 확인", () => {
  it("네이버 HTML 파일 — 파일 이름과 내용이 짝", () => {
    const [[name, body]] = Object.entries(SITE_VERIFICATION_FILES);
    expect(name).toMatch(/^naver[0-9a-f]{32}\.html$/);
    expect(body).toBe(`naver-site-verification: ${name}`);
  });
});
