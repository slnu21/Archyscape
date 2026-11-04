import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { useEditor } from "./store/editor";

// 통합 테스트(scripts/e2e.mjs)가 CDP 로 상태를 읽는 창구. 로컬 앱이라 노출해도 무해하다.
(window as unknown as { __archyscape: typeof useEditor }).__archyscape = useEditor;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
