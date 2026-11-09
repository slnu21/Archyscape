import { useEffect, useMemo, useRef, useState } from "react";
import { explodeBounds, panRect, viewBoxAttr, zoomRect, type Rect } from "../core/bounds";
import { explodeGeo } from "../core/explode";
import { impactOf } from "../core/impact";
import { nodeById } from "../core/query";
import { useEditor } from "../store/editor";
import { ExplodeScene } from "./ExplodeScene";
import { FlowDot } from "./FlowDot";
import { EXPLODE_ISO } from "./theme";

export { ExplodeScene } from "./ExplodeScene";

/** 화면 점 → SVG 사용자 좌표 */
function toUser(svg: SVGSVGElement, cx: number, cy: number): [number, number] {
  const m = svg.getScreenCTM();
  if (!m) return [cx, cy];
  const p = new DOMPoint(cx, cy).matrixTransform(m.inverse());
  return [p.x, p.y];
}

/** 분해도 — 모든 레이어를 아이소메트릭으로 띄우고 레이어 간 관계를 수직선으로. 휠 = 확대, 빈 곳 끌기 = 이동, 빈 곳 두 번 = 맞춤 */
export function Explode() {
  const doc = useEditor((s) => s.doc);
  const layer = useEditor((s) => s.layer);
  const sel = useEditor((s) => s.sel);
  const impactId = useEditor((s) => s.impact);
  const scenario = useEditor((s) => s.scenario);
  const step = useEditor((s) => s.step);
  const pulse = useEditor((s) => s.pulse);
  const set = useEditor((s) => s.set);
  const impact = useMemo(() => (impactId ? impactOf(doc, impactId) : null), [doc, impactId]);
  const flow = doc.scenarios.find((s) => s.id === scenario)?.steps[step] ?? null;
  const base = explodeBounds(doc.layers.length, explodeGeo(doc, EXPLODE_ISO));
  /** null = 전체 맞춤 */
  const [vb, setVb] = useState<Rect | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  /** 끄는 중(시작 사용자 좌표) · 실제로 움직였는지(움직였으면 클릭을 무시) */
  const drag = useRef<{ x: number; y: number; sx: number; sy: number; moved: boolean } | null>(null);
  const baseRef = useRef(base);
  baseRef.current = base;
  const vbRef = useRef(vb);
  vbRef.current = vb;

  // 휠은 passive 가 아니어야 페이지 스크롤을 막는다
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault();
      const [ux, uy] = toUser(el, ev.clientX, ev.clientY);
      const cur = vbRef.current ?? baseRef.current;
      setVb(zoomRect(cur, ux, uy, Math.exp(-ev.deltaY * 0.0015), baseRef.current));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const onPointerDown = (ev: React.PointerEvent<SVGSVGElement>) => {
    if (ev.button !== 0 && ev.button !== 1) return;
    if (ev.button === 0 && (ev.target as Element).closest("[data-id], .elabel")) return;
    const [x, y] = toUser(ev.currentTarget, ev.clientX, ev.clientY);
    drag.current = { x, y, sx: ev.clientX, sy: ev.clientY, moved: false };
  };
  const onPointerMove = (ev: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    if (!d.moved && Math.hypot(ev.clientX - d.sx, ev.clientY - d.sy) < 4) return;
    if (!d.moved) ev.currentTarget.setPointerCapture(ev.pointerId);
    d.moved = true;
    const [x, y] = toUser(ev.currentTarget, ev.clientX, ev.clientY);
    // 끄는 동안 viewBox 가 바뀌므로 시작점은 그대로 두고 차이만큼 옮긴다
    setVb((cur) => panRect(cur ?? baseRef.current, x - d.x, y - d.y));
  };
  const onPointerUp = () => {
    // 클릭 판정은 onClick 에서 moved 를 본 뒤 지운다
    setTimeout(() => (drag.current = null), 0);
  };

  const onClick = (ev: React.MouseEvent) => {
    if (drag.current?.moved) return;
    const t = ev.target as Element;
    const id = t.closest("[data-id]")?.getAttribute("data-id");
    if (id) {
      const node = nodeById(doc, id);
      if (node) set({ sel: { type: "node", id }, layer: node.layer });
      return;
    }
    const lid = t.closest("[data-layer]")?.getAttribute("data-layer");
    if (lid) set({ layer: lid, sel: null, mode: "edit" });
  };

  /** 요소를 두 번 누르면 그 레이어 편집 화면으로, 빈 곳이면 전체 맞춤 */
  const onDoubleClick = (ev: React.MouseEvent) => {
    const id = (ev.target as Element).closest("[data-id]")?.getAttribute("data-id");
    const node = id ? nodeById(doc, id) : undefined;
    if (node) set({ sel: { type: "node", id: node.id }, layer: node.layer, mode: "edit" });
    else setVb(null);
  };

  return (
    <svg
      id="ex"
      ref={svgRef}
      className={vb ? "zoomed" : ""}
      viewBox={viewBoxAttr(vb ?? base)}
      preserveAspectRatio="xMidYMid meet"
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <ExplodeScene doc={doc} flags={{ layer, sel, impact, flow, pulse }} />
      <FlowDot mode="explode" />
    </svg>
  );
}
