import { useEffect, useRef, useState } from "react";
import { explodeBounds, layerBounds, viewBoxAttr } from "../core/bounds";
import { explodeGeo } from "../core/explode";
import { imageFileName } from "../core/filename";
import { layerById, layerIndex } from "../core/query";
import { tr } from "../i18n";
import { useEditor } from "../store/editor";
import type { ArchyDoc } from "../core/types";
import { useSession } from "./session";
import { ExplodeScene } from "./ExplodeScene";
import { exportImage } from "./fileActions";
import { LayerScene } from "./LayerScene";
import { snapshotSvg, svgToPng } from "./svgSnapshot";
import { EXPLODE_ISO } from "./theme";

const EXPLODE = "__explode";

/** 내보내기 › 이미지 — 레이어 하나 또는 분해도를 SVG/PNG 로. 파워포인트에는 PNG 복사 → 붙여넣기가 가장 쉽다. */
export function ImagePanel({ doc }: { doc: ArchyDoc }) {
  const cur = useEditor((s) => s.layer);
  const attrMode = useSession((s) => s.attrMode);
  const [target, setTarget] = useState(cur);
  const [background, setBackground] = useState(true);
  const [status, setStatus] = useState("");
  const ref = useRef<SVGSVGElement>(null);
  const t = tr().image;
  const explode = target === EXPLODE || !layerById(doc, target);
  const layer = explode ? null : target;
  const rect = layer ? layerBounds(doc, layer, 40, attrMode) : explodeBounds(doc.layers.length, explodeGeo(doc, EXPLODE_ISO));
  const part = layer ? `L${layerIndex(doc, layer)} ${layerById(doc, layer)!.name}` : t.explode;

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
      flash(t.copied);
    } catch (e) {
      flash(t.copyFailed(e instanceof Error ? e.message : String(e)));
    }
  };

  return (
    <div className="imgpanel">
      <div className="imgopts">
        <label>
          {t.target}
          <select id="imgTarget" value={explode ? EXPLODE : target} onChange={(e) => setTarget(e.target.value)}>
            {[...doc.layers].reverse().map((L) => (
              <option key={L.id} value={L.id}>
                L{layerIndex(doc, L.id)} · {L.name}
              </option>
            ))}
            <option value={EXPLODE}>{t.explodeAll}</option>
          </select>
        </label>
        <label>
          <input id="imgBg" type="checkbox" checked={background} onChange={(e) => setBackground(e.target.checked)} /> {t.white}
        </label>
        <span className="meta">{t.note}</span>
      </div>
      <div className={`imgview ${background ? "" : "checker"}`}>
        <svg id="imgSrc" ref={ref} viewBox={viewBoxAttr(rect)} preserveAspectRatio="xMidYMid meet">
          {layer ? <LayerScene doc={doc} layer={layer} attrMode={attrMode} /> : <ExplodeScene doc={doc} />}
        </svg>
      </div>
      <div className="mfoot">
        <span className="meta" id="imgStatus">
          {status || t.hint}
        </span>
        <button className="btn" id="imgSvg" onClick={() => exportImage(svg(), imageFileName(doc.title, part, "svg"), "svg")}>
          {t.saveSvg}
        </button>
        <button className="btn" id="imgPng" onClick={async () => exportImage(await png(), imageFileName(doc.title, part, "png"), "png")}>
          {t.savePng}
        </button>
        <button className="btn primary" id="imgCopy" onClick={copy}>
          {t.copyPng}
        </button>
      </div>
    </div>
  );
}
