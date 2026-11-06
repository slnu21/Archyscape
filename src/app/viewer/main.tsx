// 내보낸 HTML 뷰어의 진입점 — 파일 안의 문서 JSON 을 읽어 그린다. 앱(Tauri)과 별개로 브라우저에서 돈다.

import { createRoot } from "react-dom/client";
import { parseDoc } from "../core/serialize";
import { parseViewerHash, VIEWER_DOC_ID } from "../core/viewerHtml";
import { isLang, setLang, tr } from "../i18n";
import "../styles.css";
import "./viewer.css";
import { Viewer } from "./Viewer";

// 내보낸 앱의 언어(<html lang>)로 — 받는 사람의 브라우저 언어가 아니라 만든 사람이 본 화면과 같게
const lang = document.documentElement.lang;
if (isLang(lang)) setLang(lang);

const root = createRoot(document.getElementById("root")!);
const r = parseDoc(document.getElementById(VIEWER_DOC_ID)?.textContent ?? "");
if (r.ok) {
  document.title = tr().viewer.title(r.doc.title);
  root.render(<Viewer doc={r.doc} initial={parseViewerHash(location.hash)} />);
} else {
  root.render(
    <pre className="vfail">
      {tr().viewer.cannotRead}
      {"\n"}
      {r.errors.join("\n")}
    </pre>,
  );
}