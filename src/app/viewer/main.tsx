// 내보낸 HTML 뷰어의 진입점 — 파일 안의 문서 JSON 을 읽어 그린다. 앱(Tauri)과 별개로 브라우저에서 돈다.

import { createRoot } from "react-dom/client";
import { parseDoc } from "../core/serialize";
import type { ArchyDoc } from "../core/types";
import { parseViewerHash, VIEWER_DOC_ID, VIEWER_LINKED_ID, type ViewerLinked } from "../core/viewerHtml";
import { isLang, setLang, tr } from "../i18n";
import "../styles.css";
import "./viewer.css";
import { ViewerHost } from "./Viewer";

// 내보낸 앱의 언어(<html lang>)로 — 받는 사람의 브라우저 언어가 아니라 만든 사람이 본 화면과 같게
const lang = document.documentElement.lang;
if (isLang(lang)) setLang(lang);

const root = createRoot(document.getElementById("root")!);
const r = parseDoc(document.getElementById(VIEWER_DOC_ID)?.textContent ?? "");
if (r.ok) {
  document.title = tr().viewer.title(r.doc.title);
  // 연결 파일 묶음(있으면) — 읽을 수 없는 파일은 빼고 연다(fail-soft)
  let linked: ViewerLinked = { root: "", files: [], links: {} };
  try {
    linked = JSON.parse(document.getElementById(VIEWER_LINKED_ID)?.textContent ?? "null") ?? linked;
  } catch {
    /* 묶음이 깨졌으면 맨 위 문서만 */
  }
  const docs: Record<string, ArchyDoc> = { [linked.root]: r.doc };
  for (const f of linked.files) {
    const p = parseDoc(JSON.stringify(f.doc));
    if (p.ok) docs[f.key] = p.doc;
  }
  root.render(<ViewerHost docs={docs} links={linked.links} root={linked.root} initial={parseViewerHash(location.hash)} />);
} else {
  root.render(
    <pre className="vfail">
      {tr().viewer.cannotRead}
      {"\n"}
      {r.errors.join("\n")}
    </pre>,
  );
}