// 어긋남 — 레이어 간 관계는 있는데 위 요소가 아래 요소(앵커) 위에 있지 않은 경우. 순수 함수.
// 요소마다 "자리를 정하는 관계" 하나만 본다: VM 은 호스트에서 돌고(runs-on) 스토리지에 저장되지만(stored-on) 놓이는 곳은 호스트다.

import * as C from "./commands";
import { box, isGroup, snap } from "./geometry";
import { layerIndex, nodeById } from "./query";
import type { ArchyDoc, ArchyNode, Link, LinkKind } from "./types";

const PRIORITY: LinkKind[] = ["runs-on", "located-in", "uplink", "uses", "stored-on"];

/** 요소의 자리를 정하는 관계 — 우선순위가 높은 종류, 같으면 먼저 만든 것. 아래 레이어로 가는 관계만. */
export function placementLink(doc: ArchyDoc, id: string): Link | undefined {
  const n = nodeById(doc, id);
  if (!n) return undefined;
  const li = layerIndex(doc, n.layer);
  const cands = doc.links.filter((l) => {
    const to = l.from === id ? nodeById(doc, l.to) : undefined;
    return !!to && layerIndex(doc, to.layer) < li;
  });
  return cands.sort((a, b) => PRIORITY.indexOf(a.kind) - PRIORITY.indexOf(b.kind))[0];
}

/** 위 요소의 중심이 앵커 상자 안인가 — "그 위에 놓였다" */
export const inside = (n: ArchyNode, anchor: ArchyNode) => {
  const c = box(n), b = box(anchor);
  return c.cx >= b.x0 && c.cx <= b.x1 && c.cy >= b.y0 && c.cy <= b.y1;
};

export interface Drift {
  id: string;
  anchor: string;
  kind: LinkKind;
}

/** 어긋난 요소들(layer 를 주면 그 레이어만) — 중심이 앵커 상자 밖이면 어긋남 */
export function drifts(doc: ArchyDoc, layer?: string): Drift[] {
  const out: Drift[] = [];
  for (const n of doc.nodes) {
    if (layer && n.layer !== layer) continue;
    const l = placementLink(doc, n.id);
    const a = l && nodeById(doc, l.to);
    if (l && a && !inside(n, a)) out.push({ id: n.id, anchor: a.id, kind: l.kind });
  }
  return out;
}

/** 이 요소를 자리 앵커로 삼아 그 위에 제대로 놓인 위 레이어 요소들(한 단계, 문서 순서) */
export function directRiders(doc: ArchyDoc, id: string): ArchyNode[] {
  const a = nodeById(doc, id);
  if (!a) return [];
  return doc.nodes.filter((m) => m.id !== id && placementLink(doc, m.id)?.to === id && inside(m, a));
}

/** 그 위에 놓인 요소들(재귀) — 함께 따라 움직일 것 */
function riders(doc: ArchyDoc, id: string, seen = new Set<string>()): string[] {
  const out: string[] = [];
  for (const m of directRiders(doc, id)) {
    if (seen.has(m.id)) continue;
    seen.add(m.id);
    out.push(m.id, ...riders(doc, m.id, seen));
  }
  return out;
}

/**
 * 앵커에 맞춘다. 일반 요소 위의 일반 요소는 같은 중심으로, 그룹 앵커 안의 일반 요소는 상자 안 가장 가까운 자리로,
 * 그룹은 중심을 맞춘다(자손도 함께). 그 위에 올려져 있던 요소들도 같이 따라온다. 이미 맞으면 무변경.
 */
export function alignToAnchor(doc: ArchyDoc, id: string): ArchyDoc {
  const n = nodeById(doc, id);
  const l = placementLink(doc, id);
  const a = l && nodeById(doc, l.to);
  if (!n || !a || inside(n, a)) return doc;
  const nb = box(n), ab = box(a);
  let tx: number, ty: number; // 옮길 중심
  if (!isGroup(n) && isGroup(a)) {
    // 그룹 안쪽 여백(제목줄 34 · 가장자리 10)을 두고 가장 가까운 자리
    const hw = (nb.x1 - nb.x0) / 2, hh = (nb.y1 - nb.y0) / 2;
    tx = clamp(nb.cx, ab.x0 + 10 + hw, ab.x1 - 10 - hw, ab.cx);
    ty = clamp(nb.cy, ab.y0 + 34 + hh, ab.y1 - 10 - hh, ab.cy);
  } else {
    tx = ab.cx;
    ty = ab.cy;
  }
  const dx = isGroup(n) ? snap(tx - nb.cx) : tx - nb.cx, dy = isGroup(n) ? snap(ty - nb.cy) : ty - nb.cy;
  if (!dx && !dy) return doc;
  const followers = riders(doc, id);
  let next = C.moveBy(doc, id, dx, dy);
  // 위 요소는 자기 자손까지 함께 — 이미 옮긴 것(그룹 자손)은 건너뛴다
  const moved = new Set([id, ...followers.filter((f) => isGroup(nodeById(doc, f)!))]);
  for (const f of followers) {
    if (nodeById(doc, f)?.parent && moved.has(nodeById(doc, f)!.parent!)) continue;
    next = C.moveBy(next, f, dx, dy);
  }
  return next;
}

/** lo..hi 로 자르되 상자가 너무 작아 lo>hi 면 가운데 */
const clamp = (v: number, lo: number, hi: number, mid: number) => (lo > hi ? mid : Math.min(hi, Math.max(lo, v)));

/** 어긋난 요소를 모두 맞춘다 — 아래 레이어부터(아래가 움직이면 위의 기준도 바뀌므로) */
export function alignAllDrifts(doc: ArchyDoc, layer?: string): ArchyDoc {
  let next = doc;
  const order = [...doc.layers.keys()];
  for (const i of order) {
    const L = doc.layers[i];
    if (layer && L.id !== layer) continue;
    for (const d of drifts(next, L.id)) next = alignToAnchor(next, d.id);
  }
  return next;
}
