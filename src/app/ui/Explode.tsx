import { useMemo } from "react";
import { typeInfo } from "../core/catalog";
import { explodeBounds, viewBoxAttr } from "../core/bounds";
import { nodeInfo } from "../core/custom";
import { box, groupsBySize, isGroup, pointsAttr, project, projectBox, route } from "../core/geometry";
import { FLOOR_H, FLOOR_W } from "../core/catalog";
import { impactOf } from "../core/impact";
import { edgesOfLayer, nodeById, nodesOfLayer } from "../core/query";
import { centerIso, stepTouches } from "../core/scenario";
import type { ArchyDoc, Step } from "../core/types";
import type { Selection } from "../store/editor";
import { useEditor } from "../store/editor";
import { FlowDot } from "./FlowDot";
import { NodeIcon } from "./LayerScene";
import { EXPLODE_ISO, layerColor } from "./theme";

export interface ExplodeFlags {
  layer?: string;
  sel?: Selection;
  impact?: Set<string> | null;
  flow?: Step | null;
  pulse?: string | null;
}

/** 분해도 그림 — 상태 표시는 flags 로만. 편집 화면·이미지 내보내기 공용. */
export function ExplodeScene({ doc, flags = {} }: { doc: ArchyDoc; flags?: ExplodeFlags }) {
  const { layer, sel, impact, flow = null, pulse } = flags;
  const iso = EXPLODE_ISO;
  return (
    <>
      {doc.layers.map((L, i) => {
        const lc = project(0, FLOOR_H, i, iso);
        const nodes = nodesOfLayer(doc, L.id);
        return (
          <g key={L.id} className={`eplane ${L.id === layer ? "on" : ""}`} data-layer={L.id} style={{ color: layerColor(doc, L.id) }}>
            <polygon className="pl" points={pointsAttr(projectBox({ x0: 0, y0: 0, x1: FLOOR_W, y1: FLOOR_H }, i, iso))} />
            <text className="elabel" x={lc[0] - 16} y={lc[1] + 5} textAnchor="end">
              L{i} · {L.name}
            </text>
            {groupsBySize(nodes).map((g) => (
              <polygon key={g.id} className={`egrp ${typeInfo(g.type).dashed ? "dash" : ""}`} points={pointsAttr(projectBox(box(g), i, iso))} />
            ))}
            {edgesOfLayer(doc, L.id).map((e) => {
              const a = nodeById(doc, e.from), b = nodeById(doc, e.to);
              if (!a || !b) return null;
              const pts = route(a, b).map(([x, y]) => project(x, y, i, iso));
              return <polyline key={e.id} className={`eedge ${stepTouches(flow, e.from, e.to) ? "flowing" : ""}`} points={pointsAttr(pts)} />;
            })}
            {nodes
              .filter((m) => !isGroup(m))
              .map((m) => {
                const [cx, cy] = project(m.x, m.y, i, iso);
                const cls = [sel?.type === "node" && sel.id === m.id ? "sel" : "", impact?.has(m.id) ? "imp" : "", pulse === m.id ? "pulse" : ""].join(" ");
                return (
                  <g key={m.id} data-id={m.id}>
                    <polygon className={`etile ${cls}`} points={pointsAttr(projectBox(box(m), i, iso))} />
                    <g className="eicon">
                      <NodeIcon look={nodeInfo(doc, m)} x={cx - 11} y={cy - 34} size={22} />
                    </g>
                    <text className="elbl" x={cx} y={cy + 4}>
                      {m.name}
                    </text>
                  </g>
                );
              })}
          </g>
        );
      })}
      <g>
        {doc.links.map((l) => {
          if (!nodeById(doc, l.from) || !nodeById(doc, l.to)) return null;
          const [ax, ay] = centerIso(doc, l.from, iso), [bx, by] = centerIso(doc, l.to, iso);
          const cls = [l.kind, impact?.has(l.from) && impact.has(l.to) ? "imp" : "", stepTouches(flow, l.from, l.to) ? "flowing" : ""].join(" ");
          return <line key={l.id} className={`elink ${cls}`} x1={ax} y1={ay} x2={bx} y2={by} />;
        })}
      </g>
    </>
  );
}

/** 분해도 — 모든 레이어를 아이소메트릭으로 띄우고 레이어 간 관계를 수직선으로 */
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

  const onClick = (ev: React.MouseEvent) => {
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

  /** 요소를 두 번 누르면 그 레이어 편집 화면으로 */
  const onDoubleClick = (ev: React.MouseEvent) => {
    const id = (ev.target as Element).closest("[data-id]")?.getAttribute("data-id");
    const node = id ? nodeById(doc, id) : undefined;
    if (node) set({ sel: { type: "node", id: node.id }, layer: node.layer, mode: "edit" });
  };

  return (
    <svg
      id="ex"
      viewBox={viewBoxAttr(explodeBounds(doc.layers.length, EXPLODE_ISO))}
      preserveAspectRatio="xMidYMid meet"
      onClick={onClick}
      onDoubleClick={onDoubleClick}
    >
      <ExplodeScene doc={doc} flags={{ layer, sel, impact, flow, pulse }} />
      <FlowDot mode="explode" />
    </svg>
  );
}
