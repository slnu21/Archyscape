import { defineConfig } from "vite";

// archyscape CLI — Node 용 ESM 파일 하나(core 를 함께 묶는다, 외부 의존성 없음). npm run build:cli
export default defineConfig({
  build: {
    ssr: "app/cli/main.ts",
    outDir: "cli-dist",
    emptyOutDir: true,
    copyPublicDir: false,
    target: "node18",
    rollupOptions: { output: { entryFileNames: "archyscape.mjs", banner: "#!/usr/bin/env node" } },
  },
  ssr: { noExternal: true },
});