// 내보낸 HTML 뷰어의 진입점 — 파일 안의 문서 JSON 을 읽어 그린다. 앱(Tauri)과 별개로 브라우저에서 돈다.

import { createRoot } from "react-dom/client";
import { parseDoc } from "../core/serialize";
import { parseViewerHash, VIEWER_DOC_ID } from "../core/viewerHtml";
import "../styles.css";
import "./viewer.css";
import { Viewer } from "./Viewer";

const root = createRoot(document.getElementById("root")!);
const r = parseDoc(document.getElementById(VIEWER_DOC_ID)?.textContent ?? "");
if (r.ok) {
  document.title = `${r.doc.title} — Archyscape 뷰어`;
  root.render(<Viewer doc={r.doc} initial={parseViewerHash(location.hash)} />);
} else {
  root.render(
    <pre className="vfail">
      문서를 읽을 수 없어요{"\n"}
      {r.errors.join("\n")}
    </pre>,
  );
}