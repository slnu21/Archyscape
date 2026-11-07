import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { anchorAt, anchorDrop } from "../core/anchor";
import * as C from "../core/commands";
import { FLOOR_H, FLOOR_W, NODE_TYPES } from "../core/catalog";
import { linkKindLabel, tr } from "../i18n";
import { box, isGroup } from "../core/geometry";
import { impactOf } from "../core/impact";
import { layerIndex, nodeById } from "../core/query";
import type { ArchyDoc } from "../core/types";
import { fit, toWorld, zoomAt } from "../core/viewport";
import { addCustomNode, customTypeById } from "../core/custom";
import { drifts } from "../core/drift";
import { moveMany, nodesInRect } from "../core/selection";
import { fitAnchor, fitStack, followersOf, newGrowLog, settle } from "../core/stack";
import { growNote } from "./growNote";
import { CUSTOM_DRAG, LIB_DRAG } from "./Palette";
import { placeFromLibrary } from "../core/library";
import { useSession } from "./session";
import { refLayerOf, selectedNodes, useEditor } from "../store/editor";
import { FlowDot } from "./FlowDot";
import { AttrTip, hoverTarget } from "./AttrTip";
import { NodeMenu } from "./NodeMenu";
import { connectFirst } from "./connect";
import { LayerScene } from "./LayerScene";
import { showToast } from "./Toast";

/** 화면 맞춤 — 네비게이터(우하단)·타임라인(좌하단)을 피해 위쪽에 맞춘다 */
export function fitToStage(el: Element | null) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  const view = fit({ x: 0, y: 0, w: FLOOR_W, h: FLOOR_H }, { w: r.width, h: r.height }, { left: 20, top: 64, right: r.width > 900 ? 150 : 20, bottom: 140 });
  useEditor.getState().set({ view });
}

let fitted = false;

type Drag =
  | { kind: "move"; id: string; base: ArchyDoc; sx: number; sy: number; free: boolean; followers: string[] }
  | { kind: "moveMany"; ids: string[]; base: ArchyDoc; sx: number; sy: number; followers: string[] }
  | { kind: "marquee"; x0: number; y0: number; add: boolean }
  | { kind: "resize"; id: string; base: ArchyDoc; sx: number; sy: number; w: number; h: number }
  | { kind: "pan"; cx: number; cy: number; vx: number; vy: number };

/** 이 배율 아래면 카드 설명(11px)이 8px 아래로 작아진다 — 숨긴다 */
const LOD_K = 0.75;
/** 이 배율 아래면 이름(12.5px)도 4px 남짓 — 카드를 상자로만 그린다 */
const FAR_K = 0.35;

export function Canvas() {
  const doc = useEditor((s) => s.doc);
  const layer = useEditor((s) => s.layer);
  const view = useEditor((s) => s.view);
  const sel = useEditor((s) => s.sel);
  const pending = useEditor((s) => s.pending);
  const impactId = useEditor((s) => s.impact);
  const scenario = useEditor((s) => s.scenario);
  const step = useEditor((s) => s.step);
  const pulse = useEditor((s) => s.pulse);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);
  const ref = useEditor(refLayerOf);
  /** 드래그 중 아래에 걸린 앵커 후보 */
  const [anchorId, setAnchorId] = useState<string | null>(null);
  /** Shift+빈 곳 끌기로 그리는 고르기 사각형(월드 좌표) */
  const [marquee, setMarquee] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const multi = useEditor((s) => s.multi);
  const attrMode = useSession((s) => s.attrMode);
  /** 마우스를 올린 요소(속성 툴팁) */
  const [hover, setHover] = useState<{ id: string; x: number; y: number } | null>(null);
  /** 우클릭 메뉴 */
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null);

  const impact = useMemo(() => (impactId ? impactOf(doc, impactId) : null), [doc, impactId]);
  const driftList = useMemo(() => drifts(doc, layer), [doc, layer]);
  const drift = useMemo(() => new Set(driftList.map((d) => d.id)), [driftList]);
  // 화면에 보이는 월드 범위(+ 둘레 25%) — 요소가 많은 레이어는 이 밖을 그리지 않는다
  const stageW = svgRef.current?.clientWidth ?? 0, stageH = svgRef.current?.clientHeight ?? 0;
  const clip = useMemo(() => {
    if (!stageW || !stageH) return null;
    const mx = stageW * 0.25, my = stageH * 0.25;
    const x0 = (-view.x - mx) / view.k, y0 = (-view.y - my) / view.k, x1 = (stageW - view.x + mx) / view.k, y1 = (stageH - view.y + my) / view.k;
    return { x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  }, [view, stageW, stageH]);
  // 고른 요소가 어긋났으면 앵커까지 점선 안내
  const selDrift = sel?.type === "node" ? driftList.find((d) => d.id === sel.id) : undefined;
  const driftFrom = selDrift && nodeById(doc, selDrift.id), driftTo = selDrift && nodeById(doc, selDrift.anchor);
  const flow = doc.scenarios.find((s) => s.id === scenario)?.steps[step] ?? null;
  const li = layerIndex(doc, layer);
  // 앵커는 참조 레이어가 아래일 때만(관계는 위 → 아래)
  const anchorRef = ref && layerIndex(doc, ref) < li ? ref : null;
  const anchorNode = anchorId ? nodeById(doc, anchorId) : undefined;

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
      const b = box(nodeById(st.history.present, resize)!);
      drag.current = { kind: "resize", id: resize, base: st.history.present, sx: p.x, sy: p.y, w: b.x1 - b.x0, h: b.y1 - b.y0 };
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
      if (ev.ctrlKey || ev.metaKey) {
        st.toggleNode(nodeId);
        return;
      }
      const group = selectedNodes(st);
      if (group.length > 1 && group.includes(nodeId)) {
        // 고른 묶음 안의 요소를 끌면 묶음 전체가 움직인다(앵커 스냅은 하나일 때만)
        // 위에 놓인 요소들도 따라온다(Shift 를 누르고 끌면 고른 것만)
        drag.current = { kind: "moveMany", ids: group, base: st.history.present, sx: p.x, sy: p.y, followers: followersOf(st.history.present, group) };
      } else {
        st.select({ type: "node", id: nodeId });
        drag.current = { kind: "move", id: nodeId, base: st.history.present, sx: p.x, sy: p.y, free: ev.shiftKey, followers: followersOf(st.history.present, [nodeId]) };
      }
    } else if (edgeId) {
      st.select({ type: "edge", id: edgeId });
      return;
    } else if (ev.shiftKey || ev.ctrlKey || ev.metaKey) {
      // Shift(또는 Ctrl)+빈 곳 끌기 = 사각형으로 고르기, Ctrl 이면 기존 묶음에 더한다
      drag.current = { kind: "marquee", x0: p.x, y0: p.y, add: ev.ctrlKey || ev.metaKey };
      setMarquee({ x0: p.x, y0: p.y, x1: p.x, y1: p.y });
    } else {
      if (st.sel || st.pending) st.set({ sel: null, pending: null });
      drag.current = { kind: "pan", cx: ev.clientX, cy: ev.clientY, vx: st.view.x, vy: st.view.y };
    }
    svgRef.current!.setPointerCapture(ev.pointerId);
  };

  const onPointerMove = (ev: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) {
      const h = hoverTarget(ev, useEditor.getState().doc);
      if (h?.id !== hover?.id) setHover(h);
      return;
    }
    if (hover) setHover(null);
    const st = useEditor.getState();
    if (d.kind === "pan") {
      st.set({ view: { ...st.view, x: d.vx + ev.clientX - d.cx, y: d.vy + ev.clientY - d.cy } });
      return;
    }
    const p = world(ev);
    if (d.kind === "marquee") {
      setMarquee({ x0: d.x0, y0: d.y0, x1: p.x, y1: p.y });
      return;
    }
    const dx = Math.round((p.x - d.sx) / 10) * 10, dy = Math.round((p.y - d.sy) / 10) * 10;
    if (d.kind === "resize") {
      // 카드는 위 요소가 들어갈 만큼보다 작아지지 않고(격자 다시), 커지면 부모 그룹·아래 앵커도 넓힌다
      const r = C.resizeNode(d.base, d.id, d.w + dx, d.h + dy);
      st.preview(settle(isGroup(nodeById(r, d.id)!) ? r : fitAnchor(r, d.id), d.id));
      return;
    }
    if (d.kind === "moveMany") {
      st.preview(moveMany(d.base, ev.shiftKey ? d.ids : [...d.ids, ...d.followers], dx, dy));
      return;
    }
    d.free = ev.shiftKey; // Shift = 자유 배치(앵커 스냅 끔) + 혼자만(위에 놓인 요소는 두고)
    let moved = dx || dy ? C.moveBy(d.base, d.id, dx, dy) : d.base;
    if ((dx || dy) && !d.free && d.followers.length) moved = moveMany(moved, d.followers, dx, dy);
    st.preview(moved);
    const n = nodeById(moved, d.id);
    const a = anchorRef && n && !d.free && (dx || dy) ? anchorAt(moved, anchorRef, box(n).cx, box(n).cy) : undefined;
    setAnchorId(a?.id ?? null);
  };

  const onPointerUp = (ev: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    drag.current = null;
    const st = useEditor.getState();
    if (d?.kind === "marquee") {
      setMarquee(null);
      const p = world(ev);
      const hit = nodesInRect(st.doc, st.layer, { x0: d.x0, y0: d.y0, x1: p.x, y1: p.y });
      const base = d.add ? selectedNodes(st) : [];
      st.selectNodes([...base, ...hit.filter((id) => !base.includes(id))]);
      return;
    }
    if (d?.kind === "move" && anchorId && anchorRef && !d.free) {
      // 놓은 자리의 아래 요소에 맞추고 관계를 만든다 — 이동과 함께 되돌릴 지점 하나
      const r = anchorDrop(st.doc, d.id, anchorRef);
      // 그 앵커 위가 붐비면 격자로 놓고 앵커를 키운다(아래로 연쇄) — 같은 되돌릴 지점
      const log = newGrowLog();
      const fitted = r.anchor ? fitStack(r.doc, r.anchor.id, log) : r.doc;
      st.preview(fitted);
      const grew = growNote(fitted, log);
      if (r.kind && r.anchor) showToast(`${tr().canvas.linkAdded(r.kind, linkKindLabel(r.kind), r.anchor.name)}${grew ? ` · ${grew}` : ""} · ${tr().canvas.linkAddedDrag}`);
      else if (grew) showToast(`${grew} · ${tr().common.undoHint}`);
    }
    setAnchorId(null);
    if (d && d.kind !== "pan") st.commitPreview();
  };

  const onDrop = (ev: React.DragEvent) => {
    ev.preventDefault();
    const type = ev.dataTransfer.getData("text/plain");
    const customId = type.startsWith(CUSTOM_DRAG) ? type.slice(CUSTOM_DRAG.length) : null;
    const libDef = type.startsWith(LIB_DRAG) ? useSession.getState().library.find((d) => d.label === type.slice(LIB_DRAG.length)) : undefined;
    if (!NODE_TYPES[type] && !(customId && customTypeById(useEditor.getState().doc, customId)) && !libDef) return;
    const st = useEditor.getState();
    const p = world(ev);
    let id = "";
    let linkMsg = "";
    st.apply((d) => {
      const r = (libDef ? placeFromLibrary(d, libDef, st.layer, p) : customId ? addCustomNode(d, customId, st.layer, p) : C.addNode(d, type, st.layer, p)) as { doc: ArchyDoc; id: string };
      id = r.id;
      if (!anchorRef || ev.shiftKey) return r.doc;
      const a = anchorDrop(r.doc, r.id, anchorRef);
      const log = newGrowLog();
      const fitted = a.anchor ? fitStack(a.doc, a.anchor.id, log) : a.doc;
      const grew = growNote(fitted, log);
      if (a.kind && a.anchor) linkMsg = tr().canvas.linkAdded(a.kind, linkKindLabel(a.kind), a.anchor.name) + (grew ? ` · ${grew}` : "");
      return fitted;
    });
    st.select({ type: "node", id });
    if (linkMsg) showToast(`${linkMsg} · ${tr().common.undoHint}`);
  };

  return (
    <svg
      id="cv"
      ref={svgRef}
      // 작게 볼 때는 읽히지 않는 설명·속성 글자를 숨긴다(LOD)
      className={`${drag.current?.kind === "pan" ? "panning" : ""} ${view.k < LOD_K ? "lod-lo" : ""}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onPointerLeave={() => setHover(null)}
      onContextMenu={(ev) => {
        ev.preventDefault();
        const id = (ev.target as Element).closest("[data-id]")?.getAttribute("data-id");
        setHover(null);
        if (!id) return setMenu(null);
        useEditor.getState().select({ type: "node", id });
        setMenu({ id, x: ev.clientX, y: ev.clientY });
      }}
      onDoubleClick={(ev) => {
        // 누르는 동안 svg 가 포인터를 붙잡아 대상이 svg 가 되므로 그 자리의 요소를 다시 찾는다
        const id = document.elementFromPoint(ev.clientX, ev.clientY)?.closest("[data-id]")?.getAttribute("data-id");
        if (id && useEditor.getState().tool === "select") connectFirst(id);
      }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
    >
      <g transform={`translate(${view.x},${view.y}) scale(${view.k})`}>
        <rect x={-6000} y={-6000} width={12000} height={12000} fill="url(#grid)" />
        {ref && (
          <g id="ghost">
            <LayerScene doc={doc} layer={ref} ghost far={view.k < FAR_K} clip={clip} />
          </g>
        )}
        {marquee && (
          <rect
            className="marquee"
            x={Math.min(marquee.x0, marquee.x1)}
            y={Math.min(marquee.y0, marquee.y1)}
            width={Math.abs(marquee.x1 - marquee.x0)}
            height={Math.abs(marquee.y1 - marquee.y0)}
          />
        )}
        {anchorNode && (
          <rect
            className="anchor-hl"
            x={box(anchorNode).x0 - 4}
            y={box(anchorNode).y0 - 4}
            width={box(anchorNode).x1 - box(anchorNode).x0 + 8}
            height={box(anchorNode).y1 - box(anchorNode).y0 + 8}
            rx={12}
          />
        )}
        <g id="scene">
          <LayerScene doc={doc} layer={layer} flags={{ sel, multi, drift, pending, impact, flow, pulse }} attrMode={attrMode} far={view.k < FAR_K} clip={clip} />
        </g>
        {driftFrom && driftTo && (
          <g id="driftGuide">
            <line className="drift-line" x1={box(driftFrom).cx} y1={box(driftFrom).cy} x2={box(driftTo).cx} y2={box(driftTo).cy} />
          </g>
        )}
        <FlowDot mode="edit" />
      </g>
      {hover && !menu && createPortal(<AttrTip doc={doc} id={hover.id} x={hover.x} y={hover.y} />, document.body)}
      {menu && createPortal(<NodeMenu id={menu.id} x={menu.x} y={menu.y} onClose={() => setMenu(null)} />, document.body)}
    </svg>
  );
}
