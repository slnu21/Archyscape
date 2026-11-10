import { memo } from "react";
import { attrText, type AttrMode, MAX_ATTR_LINES, shownAttrs } from "../core/attrs";
import { nodeInfo, type NodeLook } from "../core/custom";
import { tr } from "../i18n";
import { uLabel } from "../core/rack";
import { box, groupsBySize, isGroup, pathD, route, type Box } from "../core/geometry";
import { edgesOfLayer, nodeById, nodesOfLayer } from "../core/query";
import { pulseHits, stepTouches } from "../core/scenario";
import { clipPx } from "../core/text";
import { refName } from "../core/ref";
import type { ArchyDoc, ArchyNode, CustomType, Edge, Step } from "../core/types";
import type { Selection } from "../store/editor";
import { layerColor } from "./theme";

export interface SceneFlags {
  sel: Selection;
  /** 함께 고른 노드(sel 밖) */
  multi?: string[];
  /** 앵커에서 어긋난 요소 */
  drift?: Set<string>;
  /** 상세 파일을 찾을 수 없는 요소 */
  broken?: Set<string>;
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

/** 상세 파일 표시 ↗ — 누르면 탭으로(캔버스가 data-ref 를 본다) */
function RefMark({ n, x, y }: { n: ArchyNode; x: number; y: number }) {
  if (!n.ref) return null;
  return (
    <g className="reflink" data-ref={n.id} transform={`translate(${x},${y})`}>
      <title>{tr().ref.cardTip(refName(n.ref))}</title>
      <rect width={20} height={18} rx={5} />
      <text x={10} y={13}>
        ↗
      </text>
    </g>
  );
}

/** 카드·그룹 아래(안)에 늘 보이는 속성 줄 — 넘치면 "+N" */
function AttrLines({ n, mode, x, y, w }: { n: ArchyNode; mode: AttrMode; x: number; y: number; w: number }) {
  const list = shownAttrs(n, mode);
  if (!list.length) return null;
  const lines = list.slice(0, MAX_ATTR_LINES).map(attrText);
  if (list.length > MAX_ATTR_LINES) lines.push(tr().attrs.more(list.length - MAX_ATTR_LINES));
  return (
    <text className="attrs" x={x} y={y}>
      {lines.map((l, i) => (
        <tspan key={i} x={x} dy={i ? 12 : 0}>
          {clipPx(l, w, 10)}
        </tspan>
      ))}
    </text>
  );
}

/** 편집 캔버스의 한 레이어. ghost 면 상태 표시 없이 흐리게(아래 레이어 비춰 보기). attrMode: 속성을 카드 아래에 늘 보일지(고정한 것만/전부). */
/** 레이어에 요소가 이보다 많으면 화면(clip) 밖은 그리지 않는다 — 적으면 다 그린다(시험·내보내기와 같게) */
export const CULL_MIN = 300;

const meets = (a: Box, b: Box) => a.x0 <= b.x1 && b.x0 <= a.x1 && a.y0 <= b.y1 && b.y0 <= a.y1;

export function LayerScene({ doc, layer, ghost, flags = NONE, attrMode = "hover", far = false, clip = null }: { doc: ArchyDoc; layer: string; ghost?: boolean; flags?: SceneFlags; attrMode?: AttrMode; far?: boolean; clip?: Box | null }) {
  const all = nodesOfLayer(doc, layer);
  const cull = clip && all.length > CULL_MIN ? clip : null;
  // 고른 요소는 화면 밖이어도 그린다(손잡이·키보드 이동)
  const nodes = cull ? all.filter((n) => meets(box(n), cull) || (flags.sel?.type === "node" && flags.sel.id === n.id)) : all;
  const color = layerColor(doc, layer);
  const f = ghost ? NONE : flags;
  const cls = (n: ArchyNode) =>
    [
      (f.sel?.type === "node" && f.sel.id === n.id) || f.multi?.includes(n.id) ? "sel" : "",
      f.pending === n.id ? "pend" : "",
      f.impact?.has(n.id) ? "imp" : "",
      pulseHits(f.flow, f.pulse, n.id) ? "pulse" : "",
      f.drift?.has(n.id) ? "drift" : "",
      f.broken?.has(n.id) ? "refbad" : "",
    ].join(" ");

  // 요소·연결마다 memo — 끄는 동안 바뀌지 않은 것(같은 객체)은 다시 그리지 않는다(요소 수천 개에서 프레임 시간을 좌우)
  const sel1 = (id: string) => f.sel?.type === "node" && f.sel.id === id && !f.multi?.length;
  return (
    <g style={{ color }}>
      {groupsBySize(nodes).map((n) => (
        <GroupEl key={n.id} n={n} types={doc.types} cls={cls(n)} ghost={!!ghost} selected={sel1(n.id)} attrMode={attrMode} />
      ))}
      {edgesOfLayer(doc, layer).map((e) => {
        const a = nodeById(doc, e.from), b = nodeById(doc, e.to);
        if (!a || !b) return null;
        if (cull) {
          const p = box(a), q = box(b);
          if (!meets({ x0: Math.min(p.x0, q.x0), y0: Math.min(p.y0, q.y0), x1: Math.max(p.x1, q.x1), y1: Math.max(p.y1, q.y1), cx: 0, cy: 0 }, cull)) return null;
        }
        return <EdgeEl key={e.id} e={e} a={a} b={b} ghost={!!ghost} hot={stepTouches(f.flow, e.from, e.to)} selected={f.sel?.type === "edge" && f.sel.id === e.id} />;
      })}
      {nodes
        .filter((n) => !isGroup(n))
        .map((n) => (
          <CardEl key={n.id} n={n} types={doc.types} cls={cls(n)} ghost={!!ghost} selected={sel1(n.id)} attrMode={attrMode} far={far} />
        ))}
    </g>
  );
}

interface ElProps {
  n: ArchyNode;
  /** 내 개체 종류(이름·아이콘) — 문서가 바뀌어도 같은 배열이면 그대로 */
  types: CustomType[] | undefined;
  cls: string;
  ghost: boolean;
  selected: boolean;
  attrMode: AttrMode;
}

const lookOf = (types: CustomType[] | undefined, n: ArchyNode) => nodeInfo({ types } as ArchyDoc, n);

const GroupEl = memo(function GroupEl({ n, types, cls, ghost, selected, attrMode }: ElProps) {
  const t = lookOf(types, n), b = box(n);
  return (
    <g className={`grp ${cls}`} data-id={ghost ? undefined : n.id}>
      <rect className={`gbox ${t.dashed ? "dash" : ""}`} x={b.x0} y={b.y0} width={b.x1 - b.x0} height={b.y1 - b.y0} rx={14} />
      <NodeIcon look={t} x={b.x0 + 12} y={b.y0 + 10} size={17} />
      <text className="glabel" x={b.x0 + 35} y={b.y0 + 23}>
        {clipPx(n.name, b.x1 - b.x0 - 43 - (n.ref && !ghost ? 28 : 0), 12.5)}
      </text>
      {!ghost && <AttrLines n={n} mode={attrMode} x={b.x0 + 35} y={b.y0 + 38} w={b.x1 - b.x0 - 43} />}
      {!ghost && <RefMark n={n} x={b.x1 - 28} y={b.y0 + 8} />}
      {selected && <rect className="resize" data-resize={n.id} x={b.x1 - 9} y={b.y1 - 9} width={14} height={14} rx={3} />}
    </g>
  );
});

const CardEl = memo(function CardEl({ n, types, cls, ghost, selected, attrMode, far }: ElProps & { far: boolean }) {
  const b = box(n);
  const w = b.x1 - b.x0, h = b.y1 - b.y0;
  // 아주 작게 볼 때는 글자·아이콘이 읽히지 않는다 — 상자만(요소 수천 개에서 그릴 것이 1/3)
  if (far && !selected)
    return (
      <g className={`node far ${cls}`} data-id={ghost ? undefined : n.id} transform={`translate(${b.x0},${b.y0})`}>
        <rect className="card" width={w} height={h} rx={10} />
      </g>
    );
  const t = lookOf(types, n);
  // 이름·설명 칸 — 아이콘(46) 오른쪽부터 오른쪽 여백(8)까지, ↗·U 표시 자리는 뺀다
  const nameW = w - 54 - (n.ref && !ghost ? 22 : 0);
  const subW = w - 54 - (n.u ? 36 : 0);
  return (
    <g className={`node ${cls} ${w > 150 || h > 52 ? "big" : ""}`} data-id={ghost ? undefined : n.id} transform={`translate(${b.x0},${b.y0})`}>
      <rect className="card" width={w} height={h} rx={10} />
      <rect className="ibg" x={10} y={12} width={28} height={28} rx={8} />
      <NodeIcon look={t} x={14} y={16} size={20} />
      <text className="nm" x={46} y={24}>
        {clipPx(n.name, nameW, 12.5)}
      </text>
      <text className="sb" x={46} y={40}>
        {clipPx(n.sub || t.label, subW, 11)}
      </text>
      {n.u && (
        <text className="ubadge" x={w - 8} y={40}>
          {uLabel(n.u)}
        </text>
      )}
      {!ghost && <AttrLines n={n} mode={attrMode} x={4} y={h + 12} w={Math.max(w, 150) - 4} />}
      {!ghost && <RefMark n={n} x={w - 24} y={4} />}
      {selected && <rect className="resize" data-resize={n.id} x={w - 9} y={h - 9} width={14} height={14} rx={3} />}
    </g>
  );
});

const EdgeEl = memo(function EdgeEl({ e, a, b, ghost, hot, selected }: { e: Edge; a: ArchyNode; b: ArchyNode; ghost: boolean; hot: boolean; selected: boolean }) {
  const d = pathD(route(a, b));
  const mk = e.kind === "data" ? `url(#${hot ? "arrHot" : "arr"})` : undefined;
  return (
    <g data-edge={ghost ? undefined : e.id}>
      <path className={`edge k-${e.kind} ${hot ? "flowing" : ""} ${selected ? "sel" : ""}`} d={d} markerEnd={mk} />
      {!ghost && <path className="edge-hit" d={d} />}
    </g>
  );
});
