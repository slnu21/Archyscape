import { useEffect, useState } from "react";
import { imageFileName } from "../core/filename";
import { layerIndex } from "../core/query";
import { viewerHash, viewerHtml } from "../core/viewerHtml";
import { useEditor } from "../store/editor";
import viewerCss from "../../viewer-dist/viewer.css?raw";
import viewerJs from "../../viewer-dist/viewer.js?raw";
import { exportImage } from "./fileActions";

/** 내보내기 › 뷰어 — 앱 없이 브라우저로 여는 HTML 파일 하나(읽기 전용) */
export function ViewerPanel() {
  const doc = useEditor((s) => s.doc);
  const layer = useEditor((s) => s.layer);
  const [start, setStart] = useState<"layer" | "explode">("layer");
  // 시작 화면은 주소의 # 으로 — 받는 사람이 # 를 바꿔 다른 화면을 가리킬 수도 있다
  const hash = viewerHash(start === "explode" ? { mode: "explode" } : { mode: "layer", layer });
  const html = () => viewerHtml(doc, viewerJs, viewerCss, hash);
  const kb = Math.round((viewerJs.length + viewerCss.length + JSON.stringify(doc).length) / 1024);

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
          <b>앱이 없는 사람에게</b> 보낼 HTML 파일 하나를 만듭니다. 브라우저(크롬·엣지·사파리)로 열면 레이어 전환·분해도·관계·영향 분석·흐름 재생을 볼 수 있고, 고칠 수는 없습니다. 인터넷 연결 없이 열립니다.
        </p>
        <ul className="meta">
          <li>파일 크기 약 {kb} KB · 문서 전체가 들어가므로 공유 범위에 주의하세요</li>
          <li>
            주소 뒤 <code>#</code> 로 화면을 가리킬 수 있어요 — 예: <code>#layer=L2&amp;sel=vm-db</code>, <code>#mode=explode&amp;impact=ups-1</code>
          </li>
        </ul>
        <label className="vpopt">
          시작 화면
          <select id="vpStart" value={start} onChange={(e) => setStart(e.target.value as "layer" | "explode")}>
            <option value="layer">
              레이어 보기 (지금 L{layerIndex(doc, layer)})
            </option>
            <option value="explode">분해도</option>
          </select>
        </label>
      </div>
      <div className="mfoot">
        <span className="meta">파일을 열면 {start === "explode" ? "분해도" : "레이어 보기"}로 시작합니다.</span>
        <button
          className="btn primary"
          id="vpSave"
          onClick={() => exportImage(html(), imageFileName(doc.title, "뷰어", "html"), "html")}
        >
          HTML 저장…
        </button>
      </div>
    </div>
  );
}