import { StrictMode, useEffect, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { sampleDoc } from "./core/sample";
import { getLang, setLang, subscribeLang } from "./i18n";
import { pageLang, takeExampleParam } from "./platform/page";
import { isDirty, useEditor } from "./store/editor";
import { autosaveNow, initSession, loadPrefs, useSession } from "./ui/session";
import { checkRefs, createDetail, extractToDetail } from "./ui/detail";

// 통합 테스트(scripts/e2e.mjs)가 CDP 로 상태를 읽는 창구. 로컬 앱이라 노출해도 무해하다.
(window as unknown as { __archyscape: typeof useEditor }).__archyscape = useEditor;
// 자동 저장은 15초 주기라 테스트는 직접 부른다
(window as unknown as { __archyscapeSession: object }).__archyscapeSession = { useSession, autosaveNow, initSession };
// 시험용 — 저장 대화상자 없이 경로를 넣어 부른다
(window as unknown as { __archyscapeDetail: object }).__archyscapeDetail = { createDetail, extractToDetail, checkRefs };

// 시연·캡처용 주소 해시: #explode(분해도로 시작) · #impact=<id>(영향 분석 상태로 시작)
{
  const h = location.hash;
  const imp = /impact=([\w-]+)/.exec(h)?.[1];
  if (imp) useEditor.getState().set({ impact: imp, sel: { type: "node", id: imp } });
  if (h.includes("explode")) useEditor.getState().set({ mode: "explode" });
}

/** 언어가 바뀌면 화면을 통째로 다시 그린다(상태는 스토어에 있어 그대로) */
function Root() {
  const lang = useSyncExternalStore(subscribeLang, getLang);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return <App key={lang} />;
}

// 언어를 먼저 정하고 그린다 — 첫 화면부터 그 언어로. 시작 예제도 그 언어로 다시 만든다(아직 아무것도 안 고쳤으므로).
// 웹판(/ko/·/en/)은 페이지 언어가 이긴다. ?example=<id> 면 그 예제로 시작(예제 페이지의 "이 예제로 열기").
// 예제 문서는 ?example= 일 때만 따로 받는다(첫 번들을 가볍게 — 예제가 늘어도 앱 시작 크기는 그대로).
void loadPrefs().then(async () => {
  const pl = pageLang();
  if (pl) setLang(pl);
  const ex = pl ? takeExampleParam() : null;
  const exDoc = ex ? await import("./core/examples").then((m) => (m.isExampleId(ex) ? m.exampleDoc(ex, getLang()) : null)) : null;
  if (exDoc) useEditor.getState().load(exDoc, null);
  else if (getLang() !== "ko" && !isDirty(useEditor.getState())) useEditor.getState().load(sampleDoc(), null);
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <Root />
    </StrictMode>,
  );
});
