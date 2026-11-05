import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// @ts-expect-error process is a nodejs global
const host = process.env.TAURI_DEV_HOST;

// 포트 1480: md-reader(1420)·todo-md(1440)·Queuey(1460)와 겹치지 않게. 다른 앱이 같은 포트를 쓰면
// `tauri dev` 가 남의 프런트를 띄우므로 strictPort 로 막는다.
export default defineConfig(async () => ({
  plugins: [react()],
  clearScreen: false,
  server: {
    port: 1480,
    strictPort: true,
    host: host || false,
    hmr: host ? { protocol: "ws", host, port: 1481 } : undefined,
    watch: { ignored: ["**/src-tauri/**"] },
    // 저장소 루트의 AGENT-GUIDE.md 를 ?raw 로 읽는다
    fs: { allow: [".."] },
  },
}));
