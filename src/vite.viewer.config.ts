import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// 내보낸 HTML 뷰어 번들 — 파일 하나에 넣을 IIFE JS 한 개 + CSS 한 개. 앱 빌드 전에 만든다(npm run build:viewer).
export default defineConfig({
  plugins: [react()],
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    outDir: "viewer-dist",
    emptyOutDir: true,
    copyPublicDir: false,
    cssCodeSplit: false,
    lib: { entry: "app/viewer/main.tsx", formats: ["iife"], name: "ArchyscapeViewer", fileName: () => "viewer.js", cssFileName: "viewer" },
  },
});