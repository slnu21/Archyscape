import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";
import * as site from "./app/platform/site";
import { EXAMPLE_IDS } from "./app/core/examples";

// @ts-expect-error process is a nodejs global
const host = process.env.TAURI_DEV_HOST;

/** 웹판 정적 사이트 파일(archy.ondolworks.com) — `--mode web` 빌드에만 붙는다. 문자열은 app/platform/site.ts(단위 테스트). */
function webSite(): Plugin {
  return {
    name: "archyscape-web-site",
    generateBundle: {
      order: "post",
      handler(_opts, bundle) {
        const idx = bundle["index.html"];
        if (!idx || idx.type !== "asset") throw new Error("web-site: index.html 이 번들에 없다");
        const tpl = String(idx.source);
        idx.source = site.renderRootPage();
        const out: Record<string, string | Uint8Array> = {
          "404.html": site.render404(),
          _headers: site.headersFile(),
          "robots.txt": site.robotsTxt(),
          "sitemap.xml": site.sitemapXml(),
          "site.css": site.siteCss(),
          "lang-redirect.js": site.langRedirectJs(),
          ...site.SITE_VERIFICATION_FILES,
          "favicon.svg": readFileSync(new URL("../packaging/icon.svg", import.meta.url)),
          "favicon-32.png": readFileSync(new URL("./src-tauri/icons/32x32.png", import.meta.url)),
          // 검색·공유 카드 그림(1200×630) — packaging/og/og.html 을 헤드리스 Edge 로 찍은 것
          "og.png": readFileSync(new URL("../packaging/og/og.png", import.meta.url)),
        };
        for (const lang of site.LANGS) {
          out[site.fileOf(site.appPath(lang))] = site.renderAppPage(tpl, lang);
          for (const id of EXAMPLE_IDS) out[site.fileOf(site.examplePath(lang, id))] = site.renderExamplePage(lang, id);
        }
        for (const [fileName, source] of Object.entries(out)) this.emitFile({ type: "asset", fileName, source });
      },
    },
  };
}

// 포트 1480: md-reader(1420)·todo-md(1440)·Queuey(1460)와 겹치지 않게. 다른 앱이 같은 포트를 쓰면
// `tauri dev` 가 남의 프런트를 띄우므로 strictPort 로 막는다. 웹판 미리보기(`npm run preview:web`)는 1490.
export default defineConfig(async ({ mode }) => {
  const web = mode === "web";
  return {
    plugins: web ? [react(), webSite()] : [react()],
    clearScreen: false,
    // 웹판: `npm run build:web` → web-dist/ (Cloudflare Pages 루트 "/")
    ...(web ? { base: "/", build: { outDir: "web-dist", emptyOutDir: true } } : {}),
    preview: web ? { port: 1490, strictPort: true } : undefined,
    server: {
      port: 1480,
      strictPort: true,
      host: host || false,
      hmr: host ? { protocol: "ws", host, port: 1481 } : undefined,
      watch: { ignored: ["**/src-tauri/**"] },
      // 저장소 루트의 AGENT-GUIDE.md 를 ?raw 로 읽는다
      fs: { allow: [".."] },
    },
  };
});
