import { defineConfig } from "vitest/config";

// vitest 는 app/core 의 순수 로직(+ scripts 의 순수 도우미)만 돈다. DOM 도 Tauri 도 모른다.
// 앱 빌드용 vite.config.ts 와 분리 — 테스트 설정이 앱 빌드로 흘러들지 않게.
export default defineConfig({
  test: {
    environment: "node",
    include: ["app/**/*.test.ts", "scripts/**/*.test.mjs"],
  },
});
