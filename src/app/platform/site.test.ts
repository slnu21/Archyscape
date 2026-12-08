import { describe, expect, it } from "vitest";
import { EXAMPLE_IDS } from "../core/examples";
import { allPages, allPaths, appJsonLd, appPath, CSP, SITE_VERIFICATION_FILES, examplePath, exampleJsonLd, fileOf, headersFile, langRedirectJs, LANGS, OG_IMAGE, pageMeta, render404, renderAppPage, renderExamplePage, renderRootPage, robotsTxt, siteCss, SITE_URL, sitemapXml } from "./site";
import { APP_COPY, EXAMPLE_COPY } from "./siteCopy";
import { CONTACT_EMAIL } from "./contact";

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
/** 실행되는 스크립트 태그(JSON-LD 데이터 블록 제외) */
const execScripts = (html: string) => (html.match(/<script(?![^>]*type="application\/ld\+json")[^>]*>/g) ?? []).length;
/** 페이지의 JSON-LD 를 모두 파싱 */
const ldOf = (html: string) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
const metaOf = (html: string, attr: "name" | "property", key: string) => html.match(new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`))?.[1];
const renderOf = (lang: (typeof LANGS)[number], page: string) => (page === "app" ? renderAppPage(TPL, lang) : renderExamplePage(lang, page));
const escAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const textOf = (html: string) => html.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, " ");

describe("웹판 정적 사이트 — 헤더·사이트맵", () => {
  it("경로: 앱 2 + 예시 8×2, 파일 이름", () => {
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
    // x-default — 앱은 언어 고르기, 예시는 영어판
    expect(x.match(/hreflang="x-default"/g)).toHaveLength(allPaths().length);
    expect(x).toContain(`hreflang="x-default" href="${SITE_URL}/"/>`);
    expect(x).toContain(`hreflang="x-default" href="${SITE_URL}/en/examples/server-room/"/>`);
    for (const id of ["firewall-ha", "vmware-cluster", "backup", "server-room"]) for (const l of LANGS) expect(x).toContain(`<loc>${SITE_URL}/${l}/examples/${id}/</loc>`);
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
      expect(execScripts(html)).toBe(1);
      const [ld] = ldOf(html);
      expect(ld["@type"]).toBe("WebApplication");
      expect(ld.url).toBe(`${SITE_URL}/${lang}/`);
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
        expect(execScripts(html)).toBe(0);
        expect(html).toContain(`<h2>${lang === "ko" ? "이 구성의 포인트" : "Key design points"}</h2>`);
        expect(html).toContain(lang === "ko" ? "이 예시로 시작" : "Start from this example");
        for (const other of EXAMPLE_IDS) if (other !== id) expect(html, other).toContain(`href="/${lang}/examples/${other}/"`);
        expect(html).not.toContain("**");
        expect(html.match(/class="ad-slot"/g)).toHaveLength(1);
        if (lang === "en") expect(textOf(html)).not.toMatch(/[가-힣]{2}.*[가-힣]{2}.*[가-힣]{2}/s);
      });

  it("바닥글 문의 링크 — 앱·예제 페이지 모두, ko 문의 / en Contact, [Archyscape] 말머리", () => {
    for (const lang of LANGS) {
      const label = lang === "ko" ? "문의" : "Contact";
      for (const html of [renderAppPage(TPL, lang), ...EXAMPLE_IDS.map((id) => renderExamplePage(lang, id))]) {
        const foot = html.slice(html.indexOf('<footer class="site-foot">'));
        const m = foot.match(/<a class="contact" href="([^"]+)" title="([^"]+)">([^<]+)<\/a>/);
        expect(m, lang).not.toBeNull();
        const [, href, title, text] = m!;
        expect(href.startsWith(`mailto:${CONTACT_EMAIL}?subject=`)).toBe(true);
        expect(new URLSearchParams(href.split("?")[1]).get("subject")).toBe(`[Archyscape] ${label}`);
        expect(title).toBe(CONTACT_EMAIL);
        expect(text).toBe(label);
      }
    }
  });

  it("이 구성의 포인트 — 예시마다 다르고 충분히 길다(ko 300자+, en 600자+)", () => {
    for (const lang of LANGS) {
      const pts = EXAMPLE_IDS.flatMap((id) => EXAMPLE_COPY[id][lang].points);
      expect(new Set(pts).size).toBe(pts.length);
      for (const id of EXAMPLE_IDS) expect(EXAMPLE_COPY[id][lang].points.join("").length, `${id} ${lang}`).toBeGreaterThan(lang === "ko" ? 300 : 600);
    }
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
    expect(root).toContain(`<meta property="og:image" content="${SITE_URL}/og.png" />`);
    expect(root).toContain('<script src="/lang-redirect.js"></script>');
    expect(root).toContain('href="/ko/"');
    expect(root).not.toMatch(/<script>[^<]/);
    expect(langRedirectJs()).toContain("archyscape:prefs.json");
    expect(render404()).toContain('content="noindex"');
    expect(render404()).not.toContain("<script");
    expect(siteCss()).toContain("html.web body{overflow:auto}");
  });
});

describe("검색 — 제목·설명·canonical·JSON-LD·공유 카드", () => {
  const pages = allPages();

  it("페이지마다 제목·설명·canonical 이 서로 다르고 브랜드는 접미사", () => {
    expect(pages).toHaveLength(allPaths().length);
    for (const key of ["title", "desc", "path"] as const) expect(new Set(pages.map((p) => p[key])).size, key).toBe(pages.length);
    for (const p of pages) {
      expect(p.title.endsWith(" | Archyscape"), p.title).toBe(true);
      expect(p.title.startsWith("Archyscape"), p.title).toBe(false);
      expect(p.desc.length, p.path).toBeGreaterThanOrEqual(60);
      expect(p.desc.length, p.path).toBeLessThanOrEqual(220);
    }
    expect(pageMeta("ko", "app").title).toBe("서버·네트워크 구성도 그리기 — 무료 온라인 인프라 다이어그램 | Archyscape");
  });

  it("검색어 모양 예시 제목 — 기존 4 + 새 4", () => {
    const ko = Object.fromEntries(EXAMPLE_IDS.map((id) => [id, EXAMPLE_COPY[id].ko.title]));
    expect(ko["net-separation"]).toMatch(/^망분리 구성도 예시/);
    expect(ko["dr-pair"]).toMatch(/^DR 이중화 구성도/);
    expect(ko["rack-42u"]).toMatch(/^42U 랙 실장도 양식/);
    expect(ko["three-tier"]).toMatch(/^3계층 웹 구성도/);
    expect(ko["firewall-ha"]).toMatch(/^방화벽 이중화\(HA\) 구성도/);
    expect(ko["vmware-cluster"]).toMatch(/^VMware 클러스터 구성도/);
    expect(ko["backup"]).toMatch(/^백업 구성도/);
    expect(ko["server-room"]).toMatch(/^전산실\(서버실\) 배치도/);
  });

  for (const p of pages)
    it(`${p.path} — 렌더된 head 가 pageMeta 와 같고 JSON-LD 가 파싱된다`, () => {
      const html = renderOf(p.lang, p.page);
      expect(html.match(/<title>([^<]*)<\/title>/)?.[1]).toBe(escAttr(p.title));
      expect(html).toContain(`<link rel="canonical" href="${SITE_URL}${p.path}" />`);
      expect(metaOf(html, "name", "description")).toBe(escAttr(p.desc));
      for (const l of LANGS) expect(html).toContain(`<link rel="alternate" hreflang="${l}" href="${SITE_URL}${p.alt(l)}" />`);
      expect(html).toContain(`<link rel="alternate" hreflang="x-default" href="${SITE_URL}${p.xDefault}" />`);
      // 공유 카드
      expect(metaOf(html, "property", "og:title")).toBe(escAttr(p.title));
      expect(metaOf(html, "property", "og:image")).toBe(`${SITE_URL}${OG_IMAGE.path}`);
      expect(metaOf(html, "property", "og:image:width")).toBe("1200");
      expect(metaOf(html, "property", "og:image:height")).toBe("630");
      expect(metaOf(html, "property", "og:url")).toBe(`${SITE_URL}${p.path}`);
      expect(metaOf(html, "name", "twitter:card")).toBe("summary_large_image");
      expect(metaOf(html, "name", "twitter:image")).toBe(`${SITE_URL}${OG_IMAGE.path}`);
      // JSON-LD — 하나, 파싱, schema.org, 이 페이지 주소
      const lds = ldOf(html);
      expect(lds).toHaveLength(1);
      expect(lds[0]["@context"]).toBe("https://schema.org");
      const nodes = lds[0]["@graph"] ?? [lds[0]];
      expect(nodes.some((n: { url?: string }) => n.url === `${SITE_URL}${p.path}`)).toBe(true);
    });

  it("예시 JSON-LD — TechArticle + BreadcrumbList(앱 → 예시), `<` 는 이스케이프", () => {
    const ld = exampleJsonLd("ko", "firewall-ha") as { "@graph": Record<string, unknown>[] };
    expect(ld["@graph"].map((n) => n["@type"])).toEqual(["TechArticle", "BreadcrumbList"]);
    expect(ld["@graph"][0].headline).toBe(EXAMPLE_COPY["firewall-ha"].ko.h1);
    const crumbs = ld["@graph"][1].itemListElement as { position: number; item: string }[];
    expect(crumbs.map((c) => c.position)).toEqual([1, 2, 3]);
    expect(crumbs[2].item).toBe(`${SITE_URL}/ko/examples/firewall-ha/`);
    expect((appJsonLd("en") as { offers: { price: string } }).offers.price).toBe("0");
    const raw = renderExamplePage("ko", "firewall-ha").match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1];
    expect(raw).not.toContain("<");
  });

  it("og:image 대체 글은 두 언어 모두, 영어 사본에 한글 없음", () => {
    for (const l of LANGS) expect(APP_COPY[l].ogAlt.length).toBeGreaterThan(20);
    expect(APP_COPY.en.ogAlt + APP_COPY.en.title + APP_COPY.en.h1).not.toMatch(HANGUL);
  });
});

describe("검색 엔진 소유 확인", () => {
  it("네이버 HTML 파일 — 파일 이름과 내용이 짝", () => {
    const [[name, body]] = Object.entries(SITE_VERIFICATION_FILES);
    expect(name).toMatch(/^naver[0-9a-f]{32}\.html$/);
    expect(body).toBe(`naver-site-verification: ${name}`);
  });
});
