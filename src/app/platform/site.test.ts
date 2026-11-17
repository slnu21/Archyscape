import { describe, expect, it } from "vitest";
import { CSP, headersFile, render404, renderIndex, robotsTxt, SITE_URL, sitemapXml } from "./site";

const TPL = `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <title>Archyscape</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/assets/index.js"></script>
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

describe("웹판 정적 사이트 파일", () => {
  it("_headers — 모든 경로에 CSP, Cache-Control 은 경로마다 한 번만", () => {
    const f = headersFile();
    for (const p of ["/", "/index.html", "/assets/index-abc.js", "/404.html", "/robots.txt"]) {
      const h = headersFor(f, p);
      expect(h["Content-Security-Policy"]).toBe(CSP);
      expect((h["Cache-Control"] ?? "").split(",").filter((s) => s.includes("no-cache")).length).toBeLessThanOrEqual(1);
    }
    expect(headersFor(f, "/")["Cache-Control"]).toBe("no-cache");
    expect(headersFor(f, "/assets/x.js")["Cache-Control"]).toBe("public, max-age=31536000, immutable");
  });

  it("CSP — 스크립트는 자기 출처만(인라인·eval 없음), PNG 내보내기용 blob:", () => {
    expect(CSP).toContain("script-src 'self'");
    expect(CSP).not.toMatch(/script-src[^;]*unsafe/);
    expect(CSP).toMatch(/img-src[^;]*blob:/);
    expect(CSP).toContain("frame-ancestors 'none'");
  });

  it("index — 제목·설명·canonical·og·noscript, 스크립트는 그대로", () => {
    const html = renderIndex(TPL);
    expect(html).toMatch(/<title>Archyscape — [^<]+<\/title>/);
    expect(html).toContain(`<link rel="canonical" href="${SITE_URL}/" />`);
    expect(html).toContain('<meta name="description"');
    expect(html).toContain('property="og:title"');
    expect(html).toContain("<noscript>");
    expect(html).toContain('<script type="module" src="/assets/index.js"></script>');
    expect(html.match(/<script/g)).toHaveLength(1);
    expect(() => renderIndex("<html></html>")).toThrow();
  });

  it("robots·sitemap·404", () => {
    expect(robotsTxt()).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`);
    expect(sitemapXml()).toContain(`<loc>${SITE_URL}/</loc>`);
    const nf = render404();
    expect(nf).toContain('content="noindex"');
    expect(nf).not.toContain("<script");
  });
});
