import { useEffect, useState } from "react";
import { imageFileName } from "../core/filename";
import { layerIndex } from "../core/query";
import { viewerHash, viewerHtml, type ViewerLinked } from "../core/viewerHtml";
import { tr } from "../i18n";
import { useEditor } from "../store/editor";
import type { ArchyDoc } from "../core/types";
import { Rich } from "./Rich";
import viewerCss from "../../viewer-dist/viewer.css?raw";
import viewerJs from "../../viewer-dist/viewer.js?raw";
import { exportImage } from "./fileActions";

/** 내보내기 › 뷰어 — 앱 없이 브라우저로 여는 HTML 파일 하나(읽기 전용) */
export function ViewerPanel({ doc, linked }: { doc: ArchyDoc; linked?: ViewerLinked }) {
  const layer = useEditor((s) => s.layer);
  const [start, setStart] = useState<"layer" | "explode">("layer");
  // 시작 화면은 주소의 # 으로 — 받는 사람이 # 를 바꿔 다른 화면을 가리킬 수도 있다
  const hash = viewerHash(start === "explode" ? { mode: "explode" } : { mode: "layer", layer });
  const html = () => viewerHtml(doc, viewerJs, viewerCss, hash, linked);
  const t = tr().viewerPanel;
  const kb = Math.round((viewerJs.length + viewerCss.length + JSON.stringify(doc).length + (linked ? JSON.stringify(linked).length : 0)) / 1024);

  useEffect(() => {
    const w = window as unknown as { __archyscapeViewer?: object };
    w.__archyscapeViewer = { html };
    return () => {
      delete w.__archyscapeViewer;
    };
  });

  return (
    <div className="imgpanel viewerpanel">
      <div className="vpbody">
        <p>
          <Rich text={t.intro} />
        </p>
        <ul className="meta">
          <li>{t.size(kb)}</li>
          <li>
            {t.hashTip} <code>#layer=L2&amp;sel=vm-db</code>, <code>#mode=explode&amp;impact=ups-1</code>
          </li>
        </ul>
        <label className="vpopt">
          {t.start}
          <select id="vpStart" value={start} onChange={(e) => setStart(e.target.value as "layer" | "explode")}>
            <option value="layer">
              {t.startLayer(layerIndex(doc, layer))}
            </option>
            <option value="explode">{t.startExplode}</option>
          </select>
        </label>
      </div>
      <div className="mfoot">
        <span className="meta">{t.opensWith(start === "explode" ? t.startExplode : t.layerView)}</span>
        <button
          className="btn primary"
          id="vpSave"
          onClick={() => exportImage(html(), imageFileName(doc.title, t.fileName, "html"), "html")}
        >
          {t.save}
        </button>
      </div>
    </div>
  );
}