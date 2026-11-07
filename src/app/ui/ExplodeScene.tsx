import { FLOOR_H, FLOOR_W, typeInfo } from "../core/catalog";
import { nodeInfo } from "../core/custom";
import { box, groupsBySize, isGroup, pointsAttr, project, projectBox, route } from "../core/geometry";
import { edgesOfLayer, nodeById, nodesOfLayer } from "../core/query";
import { centerIso, stepTouches } from "../core/scenario";
import type { ArchyDoc, Step } from "../core/types";
import type { Selection } from "../store/editor";
import { NodeIcon } from "./LayerScene";
import { EXPLODE_ISO, layerColor } from "./theme";
export interface ExplodeFlags {
  layer?: string;
  sel?: Selection;
  impact?: Set<string> | null;
  flow?: Step | null;
  pulse?: string | null;
}

/** 레이어에 요소가 이보다 많으면 타일만(아이콘·이름 생략) — 읽히지 않고 그리기만 무겁다 */
export const DENSE_TILES = 400;

/** 분해도 그림 — 상태 표시는 flags 로만. 편집 화면·이미지 내보내기 공용. */
export function ExplodeScene({ doc, flags = {} }: { doc: ArchyDoc; flags?: ExplodeFlags }) {
  const { layer, sel, impact, flow = null, pulse } = flags;
  const iso = EXPLODE_ISO;
  return (
    <>
      {doc.layers.map((L, i) => {
        const lc = project(0, FLOOR_H, i, iso);
        const nodes = nodesOfLayer(doc, L.id);
        const dense = nodes.length > DENSE_TILES;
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
                if (dense) return <polygon key={m.id} data-id={m.id} className={`etile ${cls}`} points={pointsAttr(projectBox(box(m), i, iso))} />;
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
