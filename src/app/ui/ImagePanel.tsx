import { useEffect, useRef, useState } from "react";
import { explodeBounds, layerBounds, viewBoxAttr } from "../core/bounds";
import { imageFileName } from "../core/filename";
import { layerById, layerIndex } from "../core/query";
import { useEditor } from "../store/editor";
import { ExplodeScene } from "./ExplodeScene";
import { exportImage } from "./fileActions";
import { LayerScene } from "./LayerScene";
import { snapshotSvg, svgToPng } from "./svgSnapshot";
import { EXPLODE_ISO } from "./theme";

const EXPLODE = "__explode";

/** 내보내기 › 이미지 — 레이어 하나 또는 분해도를 SVG/PNG 로. 파워포인트에는 PNG 복사 → 붙여넣기가 가장 쉽다. */
export function ImagePanel() {
  const doc = useEditor((s) => s.doc);
  const cur = useEditor((s) => s.layer);
  const [target, setTarget] = useState(cur);
  const [background, setBackground] = useState(true);
  const [status, setStatus] = useState("");
  const ref = useRef<SVGSVGElement>(null);
  const explode = target === EXPLODE || !layerById(doc, target);
  const layer = explode ? null : target;
  const rect = layer ? layerBounds(doc, layer) : explodeBounds(doc.layers.length, EXPLODE_ISO);
  const part = layer ? `L${layerIndex(doc, layer)} ${layerById(doc, layer)!.name}` : "분해도";

  const svg = () => snapshotSvg(ref.current!, { rect, background });
  const png = async () => new Uint8Array(await (await svgToPng(svg(), rect, 2)).arrayBuffer());
  // 통합 테스트 창구 — 저장 대화상자는 CDP 로 못 누르므로 만든 SVG·PNG 를 직접 본다
  useEffect(() => {
    const w = window as unknown as { __archyscapeImage?: object };
    w.__archyscapeImage = {
      svg,
      png: async () => {
        const b = await svgToPng(svg(), rect, 2);
        const bmp = await createImageBitmap(b);
        return { type: b.type, w: bmp.width, h: bmp.height, rect };
      },
    };
    return () => {
      delete w.__archyscapeImage;
    };
  });
  const flash = (s: string) => {
    setStatus(s);
    setTimeout(() => setStatus(""), 1600);
  };
  const copy = async () => {
    try {
      const blob = await svgToPng(svg(), rect, 2);
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      flash("복사됨 — 파워포인트에 Ctrl+V");
    } catch (e) {
      flash(`복사 실패: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  return (
    <div className="imgpanel">
      <div className="imgopts">
        <label>
          대상
          <select id="imgTarget" value={explode ? EXPLODE : target} onChange={(e) => setTarget(e.target.value)}>
            {[...doc.layers].reverse().map((L) => (
              <option key={L.id} value={L.id}>
                L{layerIndex(doc, L.id)} · {L.name}
              </option>
            ))}
            <option value={EXPLODE}>분해도(전체 레이어)</option>
          </select>
        </label>
        <label>
          <input id="imgBg" type="checkbox" checked={background} onChange={(e) => setBackground(e.target.checked)} /> 흰 배경
        </label>
        <span className="meta">늘 밝은 테마로 내보냅니다 · PNG 는 2배 해상도</span>
      </div>
      <div className={`imgview ${background ? "" : "checker"}`}>
        <svg id="imgSrc" ref={ref} viewBox={viewBoxAttr(rect)} preserveAspectRatio="xMidYMid meet">
          {layer ? <LayerScene doc={doc} layer={layer} /> : <ExplodeScene doc={doc} />}
        </svg>
      </div>
      <div className="mfoot">
        <span className="meta" id="imgStatus">
          {status || "SVG 는 확대해도 깨지지 않고, 파워포인트에서 \"도형으로 변환\"하면 고칠 수 있어요."}
        </span>
        <button className="btn" id="imgSvg" onClick={() => exportImage(svg(), imageFileName(doc.title, part, "svg"), "svg")}>
          SVG 저장…
        </button>
        <button className="btn" id="imgPng" onClick={async () => exportImage(await png(), imageFileName(doc.title, part, "png"), "png")}>
          PNG 저장…
        </button>
        <button className="btn primary" id="imgCopy" onClick={copy}>
          PNG 복사
        </button>
      </div>
    </div>
  );
}
