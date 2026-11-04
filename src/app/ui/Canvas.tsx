import { useEffect, useMemo, useRef } from "react";
import * as C from "../core/commands";
import { FLOOR_H, FLOOR_W, NODE_TYPES } from "../core/catalog";
import { impactOf } from "../core/impact";
import { layerIndex, nodeById } from "../core/query";
import type { ArchyDoc } from "../core/types";
import { fit, toWorld, zoomAt } from "../core/viewport";
import { useEditor } from "../store/editor";
import { FlowDot } from "./FlowDot";
import { LayerScene } from "./LayerScene";

/** 화면 맞춤 — 네비게이터(우하단)·타임라인(좌하단)을 피해 위쪽에 맞춘다 */
export function fitToStage(el: Element | null) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  const view = fit({ x: 0, y: 0, w: FLOOR_W, h: FLOOR_H }, { w: r.width, h: r.height }, { left: 20, top: 64, right: r.width > 900 ? 150 : 20, bottom: 140 });
  useEditor.getState().set({ view });
}

let fitted = false;

type Drag =
  | { kind: "move"; id: string; base: ArchyDoc; sx: number; sy: number }
  | { kind: "resize"; id: string; base: ArchyDoc; sx: number; sy: number; w: number; h: number }
  | { kind: "pan"; cx: number; cy: number; vx: number; vy: number };

export function Canvas() {
  const doc = useEditor((s) => s.doc);
  const layer = useEditor((s) => s.layer);
  const view = useEditor((s) => s.view);
  const ghost = useEditor((s) => s.ghost);
  const sel = useEditor((s) => s.sel);
  const pending = useEditor((s) => s.pending);
  const impactId = useEditor((s) => s.impact);
  const scenario = useEditor((s) => s.scenario);
  const step = useEditor((s) => s.step);
  const pulse = useEditor((s) => s.pulse);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);

  const impact = useMemo(() => (impactId ? impactOf(doc, impactId) : null), [doc, impactId]);
  const flow = doc.scenarios.find((s) => s.id === scenario)?.steps[step] ?? null;
  const li = layerIndex(doc, layer);
  const below = ghost && li > 0 ? doc.layers[li - 1].id : null;

  useEffect(() => {
    const el = svgRef.current;
    // 처음 한 번만 화면 맞춤 — 분해도에서 돌아올 때는 보던 위치를 지킨다
    if (!fitted) {
      fitToStage(el);
      fitted = true;
    }
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault();
      const r = el!.getBoundingClientRect();
      const v = useEditor.getState().view;
      useEditor.getState().set({ view: zoomAt(v, ev.clientX - r.left, ev.clientY - r.top, v.k * Math.exp(-ev.deltaY * 0.0015)) });
    };
    el?.addEventListener("wheel", onWheel, { passive: false });
    return () => el?.removeEventListener("wheel", onWheel);
  }, []);

  const world = (ev: { clientX: number; clientY: number }) => {
    const r = svgRef.current!.getBoundingClientRect();
    return toWorld(useEditor.getState().view, ev.clientX - r.left, ev.clientY - r.top);
  };

  const onPointerDown = (ev: React.PointerEvent<SVGSVGElement>) => {
    if (ev.button !== 0) return;
    const st = useEditor.getState();
    const t = ev.target as Element;
    const resize = t.closest("[data-resize]")?.getAttribute("data-resize");
    const nodeId = t.closest("[data-id]")?.getAttribute("data-id");
    const edgeId = t.closest("[data-edge]")?.getAttribute("data-edge");
    const p = world(ev);
    if (resize) {
      const n = nodeById(st.history.present, resize)!;
      drag.current = { kind: "resize", id: resize, base: st.history.present, sx: p.x, sy: p.y, w: n.w ?? 280, h: n.h ?? 180 };
    } else if (nodeId) {
      if (st.tool === "connect") {
        if (!st.pending) st.set({ pending: nodeId, sel: { type: "node", id: nodeId } });
        else {
          let created: string | null = null;
          st.apply((d) => {
            const r = C.addEdge(d, st.pending!, nodeId);
            created = r.id;
            return r.doc;
          });
          st.set({ pending: null, sel: created ? { type: "edge", id: created } : { type: "node", id: nodeId } });
        }
        return;
      }
      st.select({ type: "node", id: nodeId });
      drag.current = { kind: "move", id: nodeId, base: st.history.present, sx: p.x, sy: p.y };
    } else if (edgeId) {
      st.select({ type: "edge", id: edgeId });
      return;
    } else {
      if (st.sel || st.pending) st.set({ sel: null, pending: null });
      drag.current = { kind: "pan", cx: ev.clientX, cy: ev.clientY, vx: st.view.x, vy: st.view.y };
    }
    svgRef.current!.setPointerCapture(ev.pointerId);
  };

  const onPointerMove = (ev: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    const st = useEditor.getState();
    if (d.kind === "pan") {
      st.set({ view: { ...st.view, x: d.vx + ev.clientX - d.cx, y: d.vy + ev.clientY - d.cy } });
      return;
    }
    const p = world(ev);
    const dx = Math.round((p.x - d.sx) / 10) * 10, dy = Math.round((p.y - d.sy) / 10) * 10;
    if (d.kind === "move") st.preview(dx || dy ? C.moveBy(d.base, d.id, dx, dy) : d.base);
    else st.preview(C.resizeGroup(d.base, d.id, d.w + dx, d.h + dy));
  };

  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (d && d.kind !== "pan") useEditor.getState().commitPreview();
  };

  const onDrop = (ev: React.DragEvent) => {
    ev.preventDefault();
    const type = ev.dataTransfer.getData("text/plain");
    if (!NODE_TYPES[type]) return;
    const st = useEditor.getState();
    const p = world(ev);
    let id = "";
    st.apply((d) => {
      const r = C.addNode(d, type, st.layer, p);
      id = r.id;
      return r.doc;
    });
    st.select({ type: "node", id });
  };

  return (
    <svg
      id="cv"
      ref={svgRef}
      className={drag.current?.kind === "pan" ? "panning" : ""}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
    >
      <g transform={`translate(${view.x},${view.y}) scale(${view.k})`}>
        <rect x={-6000} y={-6000} width={12000} height={12000} fill="url(#grid)" />
        {below && (
          <g id="ghost">
            <LayerScene doc={doc} layer={below} ghost />
          </g>
        )}
        <g id="scene">
          <LayerScene doc={doc} layer={layer} flags={{ sel, pending, impact, flow, pulse }} />
        </g>
        <FlowDot mode="edit" />
      </g>
    </svg>
  );
}
