
import { attrText, type AttrMode, MAX_ATTR_LINES, shownAttrs } from "../core/attrs";
import { nodeInfo, type NodeLook } from "../core/custom";
import { tr } from "../i18n";
import { uLabel } from "../core/rack";
import { box, groupsBySize, isGroup, pathD, route } from "../core/geometry";
import { edgesOfLayer, nodeById, nodesOfLayer } from "../core/query";
import { stepTouches } from "../core/scenario";
import { clipText as clip } from "../core/text";
import type { ArchyDoc, ArchyNode, Step } from "../core/types";
import type { Selection } from "../store/editor";
import { layerColor } from "./theme";

export interface SceneFlags {
  sel: Selection;
  /** 함께 고른 노드(sel 밖) */
  multi?: string[];
  /** 앵커에서 어긋난 요소 */
  drift?: Set<string>;
  pending: string | null;
  impact: Set<string> | null;
  flow: Step | null;
  pulse: string | null;
}

const NONE: SceneFlags = { sel: null, pending: null, impact: null, flow: null, pulse: null };

/** 종류 아이콘 — 사용자 개체가 글자를 정했으면 글자 */
export function NodeIcon({ look, x, y, size }: { look: NodeLook; x: number; y: number; size: number }) {
  if (!look.glyph) return <use href={`#i-${look.icon}`} x={x} y={y} width={size} height={size} />;
  return (
    <text className="glyph" x={x + size / 2} y={y + size / 2} fontSize={size * (look.glyph.length > 1 ? 0.55 : 0.75)}>
      {look.glyph}
    </text>
  );
}

/** 카드·그룹 아래(안)에 늘 보이는 속성 줄 — 넘치면 "+N" */
function AttrLines({ n, mode, x, y }: { n: ArchyNode; mode: AttrMode; x: number; y: number }) {
  const list = shownAttrs(n, mode);
  if (!list.length) return null;
  const lines = list.slice(0, MAX_ATTR_LINES).map(attrText);
  if (list.length > MAX_ATTR_LINES) lines.push(tr().attrs.more(list.length - MAX_ATTR_LINES));
  return (
    <text className="attrs" x={x} y={y}>
      {lines.map((l, i) => (
        <tspan key={i} x={x} dy={i ? 12 : 0}>
          {clip(l, 26)}
        </tspan>
      ))}
    </text>
  );
}

/** 편집 캔버스의 한 레이어. ghost 면 상태 표시 없이 흐리게(아래 레이어 비춰 보기). attrMode: 속성을 카드 아래에 늘 보일지(고정한 것만/전부). */
export function LayerScene({ doc, layer, ghost, flags = NONE, attrMode = "hover" }: { doc: ArchyDoc; layer: string; ghost?: boolean; flags?: SceneFlags; attrMode?: AttrMode }) {
  const nodes = nodesOfLayer(doc, layer);
  const color = layerColor(doc, layer);
  const f = ghost ? NONE : flags;
  const cls = (n: ArchyNode) =>
    [
      (f.sel?.type === "node" && f.sel.id === n.id) || f.multi?.includes(n.id) ? "sel" : "",
      f.pending === n.id ? "pend" : "",
      f.impact?.has(n.id) ? "imp" : "",
      f.pulse === n.id ? "pulse" : "",
      f.drift?.has(n.id) ? "drift" : "",
    ].join(" ");

  return (
    <g style={{ color }}>
      {groupsBySize(nodes).map((n) => {
        const t = nodeInfo(doc, n), b = box(n);
        const selected = f.sel?.type === "node" && f.sel.id === n.id && !f.multi?.length;
        return (
          <g key={n.id} className={`grp ${cls(n)}`} data-id={ghost ? undefined : n.id}>
            <rect className={`gbox ${t.dashed ? "dash" : ""}`} x={b.x0} y={b.y0} width={b.x1 - b.x0} height={b.y1 - b.y0} rx={14} />
            <NodeIcon look={t} x={b.x0 + 12} y={b.y0 + 10} size={17} />
            <text className="glabel" x={b.x0 + 35} y={b.y0 + 23}>
              {n.name}
            </text>
            {!ghost && <AttrLines n={n} mode={attrMode} x={b.x0 + 35} y={b.y0 + 38} />}
            {selected && <rect className="resize" data-resize={n.id} x={b.x1 - 9} y={b.y1 - 9} width={14} height={14} rx={3} />}
          </g>
        );
      })}
      {edgesOfLayer(doc, layer).map((e) => {
        const a = nodeById(doc, e.from), b = nodeById(doc, e.to);
        if (!a || !b) return null;
        const d = pathD(route(a, b));
        const hot = stepTouches(f.flow, e.from, e.to);
        const selected = f.sel?.type === "edge" && f.sel.id === e.id;
        const mk = e.kind === "data" ? `url(#${hot ? "arrHot" : "arr"})` : undefined;
        return (
          <g key={e.id} data-edge={ghost ? undefined : e.id}>
            <path className={`edge k-${e.kind} ${hot ? "flowing" : ""} ${selected ? "sel" : ""}`} d={d} markerEnd={mk} />
            {!ghost && <path className="edge-hit" d={d} />}
          </g>
        );
      })}
      {nodes
        .filter((n) => !isGroup(n))
        .map((n) => {
          const t = nodeInfo(doc, n), b = box(n);
          const w = b.x1 - b.x0, h = b.y1 - b.y0;
          // 넓어진 카드는 이름을 더 보여 준다
          const more = Math.floor((w - 150) / 7);
          const selected = f.sel?.type === "node" && f.sel.id === n.id && !f.multi?.length;
          return (
            <g key={n.id} className={`node ${cls(n)} ${w > 150 || h > 52 ? "big" : ""}`} data-id={ghost ? undefined : n.id} transform={`translate(${b.x0},${b.y0})`}>
              <rect className="card" width={w} height={h} rx={10} />
              <rect className="ibg" x={10} y={12} width={28} height={28} rx={8} />
              <NodeIcon look={t} x={14} y={16} size={20} />
              <text className="nm" x={46} y={24}>
                {clip(n.name, 13 + more)}
              </text>
              <text className="sb" x={46} y={40}>
                {clip(n.sub || t.label, (n.u ? 10 : 15) + more)}
              </text>
              {n.u && (
                <text className="ubadge" x={w - 8} y={40}>
                  {uLabel(n.u)}
                </text>
              )}
              {!ghost && <AttrLines n={n} mode={attrMode} x={4} y={h + 12} />}
              {selected && <rect className="resize" data-resize={n.id} x={w - 9} y={h - 9} width={14} height={14} rx={3} />}
            </g>
          );
        })}
    </g>
  );
}
