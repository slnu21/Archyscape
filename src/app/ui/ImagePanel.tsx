import { useEffect, useMemo, useRef, useState } from "react";
import { explodeBounds, layerBounds, type Rect, viewBoxAttr } from "../core/bounds";
import { explodeGeo } from "../core/explode";
import { imageFileName } from "../core/filename";
import { figureSvg, layoutLayered } from "../core/layered";
import { layerById, layerIndex } from "../core/query";
import { tr } from "../i18n";
import { useEditor } from "../store/editor";
import type { ArchyDoc } from "../core/types";
import { useSession } from "./session";
import { ExplodeScene } from "./ExplodeScene";
import { exportImage } from "./fileActions";
import { iconSymbol } from "./icons";
import { LayerScene } from "./LayerScene";
import { snapshotSvg, svgToPng } from "./svgSnapshot";
import { EXPLODE_ISO } from "./theme";

const EXPLODE = "__explode";
const LAYERED = "__layered";

/** 내보내기 › 이미지 — 레이어 하나·분해도·계층도를 SVG/PNG 로. 파워포인트에는 PNG 복사 → 붙여넣기가 가장 쉽다. */
export function ImagePanel({ doc }: { doc: ArchyDoc }) {
  const cur = useEditor((s) => s.layer);
  const attrMode = useSession((s) => s.attrMode);
  const [target, setTarget] = useState(cur);
  const [background, setBackground] = useState(true);
  const [status, setStatus] = useState("");
  // 계층도 옵션 — 뺀 레이어(기본은 전부 넣음), 그 밖의 관계 선(기본 끔), 제목·범례(기본 켬)
  const [hidden, setHidden] = useState<string[]>([]);
  const [relations, setRelations] = useState(false);
  const [titleLegend, setTitleLegend] = useState(true);
  const ref = useRef<SVGSVGElement>(null);
  const t = tr().image;
  const layered = target === LAYERED;
  const explode = !layered && (target === EXPLODE || !layerById(doc, target));
  const layer = explode || layered ? null : target;

  // 계층도는 core 가 SVG 문자열까지 만든다 — 화면 미리보기도 같은 문자열
  const fig = useMemo(
    () => (layered ? layoutLayered(doc, { layers: doc.layers.map((L) => L.id).filter((id) => !hidden.includes(id)), secondary: relations, title: titleLegend, legend: titleLegend }) : null),
    [layered, doc, hidden, relations, titleLegend],
  );
  const layeredText = (bg: boolean) => figureSvg(fig!, { background: bg, symbol: iconSymbol });
  const rect: Rect = fig ? { x: 0, y: 0, w: fig.w, h: fig.h } : layer ? layerBounds(doc, layer, 40, attrMode) : explodeBounds(doc.layers.length, explodeGeo(doc, EXPLODE_ISO));
  const part = layered ? t.layered : layer ? `L${layerIndex(doc, layer)} ${layerById(doc, layer)!.name}` : t.explode;

  const svg = () => (fig ? layeredText(background) : snapshotSvg(ref.current!, { rect, background }));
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
  const toggleLayer = (id: string, on: boolean) => setHidden((h) => (on ? h.filter((x) => x !== id) : [...h, id]));

  return (
    <div className="imgpanel">
      <div className="imgopts">
        <label>
          {t.target}
          <select id="imgTarget" value={layered ? LAYERED : explode ? EXPLODE : target} onChange={(e) => setTarget(e.target.value)}>
            {[...doc.layers].reverse().map((L) => (
              <option key={L.id} value={L.id}>
                L{layerIndex(doc, L.id)} · {L.name}
              </option>
            ))}
            <option value={EXPLODE}>{t.explodeAll}</option>
            <option value={LAYERED}>{t.layeredAll}</option>
          </select>
        </label>
        <label>
          <input id="imgBg" type="checkbox" checked={background} onChange={(e) => setBackground(e.target.checked)} /> {t.white}
        </label>
        {layered && (
          <>
            <label title={t.relationsTip}>
              <input id="imgRel" type="checkbox" checked={relations} onChange={(e) => setRelations(e.target.checked)} /> {t.relations}
            </label>
            <label>
              <input id="imgTitle" type="checkbox" checked={titleLegend} onChange={(e) => setTitleLegend(e.target.checked)} /> {t.titleLegend}
            </label>
          </>
        )}
        <span className="meta">{t.note}</span>
      </div>
      {layered && (
        <div className="imglayers" id="imgLayers">
          <span className="meta">{t.layers}</span>
          {[...doc.layers].reverse().map((L) => (
            <label key={L.id}>
              <input type="checkbox" data-layer={L.id} checked={!hidden.includes(L.id)} onChange={(e) => toggleLayer(L.id, e.target.checked)} /> L{layerIndex(doc, L.id)} · {L.name}
            </label>
          ))}
        </div>
      )}
      <div className={`imgview ${background ? "" : "checker"}`}>
        {fig ? (
          // 미리보기는 늘 투명 바탕 문자열(배경은 .imgview 가 보여 준다) — 내보낼 때만 흰 배경을 넣는다
          <div className="imglayered" id="imgLayered" dangerouslySetInnerHTML={{ __html: layeredText(false) }} />
        ) : (
          <svg id="imgSrc" ref={ref} viewBox={viewBoxAttr(rect)} preserveAspectRatio="xMidYMid meet">
            {layer ? <LayerScene doc={doc} layer={layer} attrMode={attrMode} /> : <ExplodeScene doc={doc} />}
          </svg>
        )}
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
