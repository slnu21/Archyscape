import { describe, expect, it } from "vitest";
import conf from "../../src-tauri/tauri.conf.json";

// e2e 는 끌어 놓기를 JS DragEvent 로 흉내 내므로 이 설정이 틀려도 통과한다 — 설정 자체를 지킨다.
describe("tauri.conf.json", () => {
  it("창의 OS 파일 끌어 놓기를 꺼 둔다(켜져 있으면 WebView2 가 팔레트 → 캔버스 HTML5 끌어 놓기를 막는다)", () => {
    for (const w of conf.app.windows) expect(w.dragDropEnabled).toBe(false);
  });
});
