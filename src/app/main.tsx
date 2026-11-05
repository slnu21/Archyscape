import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { useEditor } from "./store/editor";
import { autosaveNow, initSession, useSession } from "./ui/session";

// 통합 테스트(scripts/e2e.mjs)가 CDP 로 상태를 읽는 창구. 로컬 앱이라 노출해도 무해하다.
(window as unknown as { __archyscape: typeof useEditor }).__archyscape = useEditor;
// 자동 저장은 15초 주기라 테스트는 직접 부른다
(window as unknown as { __archyscapeSession: object }).__archyscapeSession = { useSession, autosaveNow, initSession };

// 시연·캡처용 주소 해시: #explode(분해도로 시작) · #impact=<id>(영향 분석 상태로 시작)
{
  const h = location.hash;
  const imp = /impact=([\w-]+)/.exec(h)?.[1];
  if (imp) useEditor.getState().set({ impact: imp, sel: { type: "node", id: imp } });
  if (h.includes("explode")) useEditor.getState().set({ mode: "explode" });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
