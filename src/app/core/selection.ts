// 여러 요소를 한꺼번에 다루는 명령 — 이동·삭제·복사/붙여넣기·정렬·분배. 전부 순수 함수.
// 선택은 한 레이어 안의 노드 id 목록이다. 그룹과 그 자손이 같이 골라졌으면 그룹만 움직인다(두 번 움직이지 않게).

import { box, containerAt, descendants, isGroup, snap } from "./geometry";
import { deleteNode, placeNodes } from "./commands";
import { newId, nodeById } from "./query";
import type { ArchyDoc, ArchyNode, Edge } from "./types";

/** 조상이 함께 골라진 id 는 뺀다 */
export function topLevel(doc: ArchyDoc, ids: string[]): string[] {
  const set = new Set(ids);
  const inside = (id: string) => {
    let p = nodeById(doc, id)?.parent;
    for (let guard = 0; p && guard < 64; guard++) {
      if (set.has(p)) return true;
      p = nodeById(doc, p)?.parent;
    }
    return false;
  };
  return ids.filter((id, i) => nodeById(doc, id) && ids.indexOf(id) === i && !inside(id));
}

/** 같은 레이어에서 사각형 안에 상자가 다 들어오는 노드 */
export function nodesInRect(doc: ArchyDoc, layer: string, r: { x0: number; y0: number; x1: number; y1: number }): string[] {
  const x0 = Math.min(r.x0, r.x1), x1 = Math.max(r.x0, r.x1), y0 = Math.min(r.y0, r.y1), y1 = Math.max(r.y0, r.y1);
  return doc.nodes
    .filter((n) => {
      if (n.layer !== layer) return false;
      const b = box(n);
      return b.x0 >= x0 && b.x1 <= x1 && b.y0 >= y0 && b.y1 <= y1;
    })
    .map((n) => n.id);
}

/** 각 노드를 저마다의 (dx,dy) 로 — 그룹은 자손까지. 옮긴 일반 노드는 놓인 곳의 그룹으로 소속을 다시 정한다. */
function moveEach(doc: ArchyDoc, deltas: Record<string, { dx: number; dy: number }>): ArchyDoc {
  const pos: Record<string, { x: number; y: number }> = {};
  const roots = Object.keys(deltas);
  for (const id of roots) {
    const { dx, dy } = deltas[id];
    if (!dx && !dy) continue;
    for (const m of [id, ...descendants(doc, id)]) {
      const n = nodeById(doc, m);
      if (n) pos[m] = { x: n.x + dx, y: n.y + dy };
    }
  }
  if (!Object.keys(pos).length) return doc;
  let next = placeNodes(doc, pos);
  const movedGroups = new Set(roots.filter((id) => pos[id] && isGroup(nodeById(doc, id)!)));
  for (const id of roots) {
    const n = nodeById(next, id);
    if (!n || isGroup(n) || !pos[id]) continue;
    // 함께 옮긴 그룹 안에서 나온 게 아니면, 놓인 자리의 그룹이 새 부모
    const par = containerAt(next, n.layer, n.x, n.y, new Set([n.id]));
    const parent = par?.id;
    if (parent === n.parent) continue;
    if (!parent && n.parent && movedGroups.has(n.parent)) continue;
    next = {
      ...next,
      nodes: next.nodes.map((m) => {
        if (m.id !== id) return m;
        const { parent: _old, u: _u, ...rest } = m;
        return parent ? { ...rest, parent } : rest;
      }),
    };
  }
  return next;
}

/** 고른 요소를 함께 (dx,dy) 만큼 — 드래그 미리보기·방향키 공용 */
export function moveMany(doc: ArchyDoc, ids: string[], dx: number, dy: number): ArchyDoc {
  if (!dx && !dy) return doc;
  const deltas: Record<string, { dx: number; dy: number }> = {};
  for (const id of topLevel(doc, ids)) deltas[id] = { dx, dy };
  return moveEach(doc, deltas);
}

export function deleteMany(doc: ArchyDoc, ids: string[]): ArchyDoc {
  let next = doc;
  for (const id of ids) next = deleteNode(next, id);
  return next;
}

/** 복사해 둔 조각 — 노드(그룹이면 자손 포함)와 그 사이의 같은 레이어 연결. 레이어 간 관계는 담지 않는다. */
export interface Clip {
  layer: string;
  nodes: ArchyNode[];
  edges: Edge[];
}

export function copyNodes(doc: ArchyDoc, ids: string[]): Clip | null {
  const roots = topLevel(doc, ids);
  if (!roots.length) return null;
  const all = new Set<string>();
  for (const id of roots) for (const m of [id, ...descendants(doc, id)]) all.add(m);
  const nodes = doc.nodes.filter((n) => all.has(n.id));
  const edges = doc.edges.filter((e) => all.has(e.from) && all.has(e.to));
  return { layer: nodes[0].layer, nodes, edges };
}

/**
 * 조각을 layer 에 (dx,dy) 비켜서 붙인다. 새 id 를 받고, 조각 안의 소속·연결은 새 id 로 잇는다.
 * 조각 밖 그룹에 들어 있던 일반 노드는 붙인 자리의 그룹으로 소속을 다시 정한다.
 */
export function pasteClip(doc: ArchyDoc, clip: Clip, layer: string, dx: number, dy: number): { doc: ArchyDoc; ids: string[] } {
  if (!clip.nodes.length) return { doc, ids: [] };
  const remap = new Map<string, string>();
  let next: ArchyDoc = doc;
  const added: ArchyNode[] = [];
  for (const n of clip.nodes) {
    const id = newId(next, n.type);
    remap.set(n.id, id);
    // 랙 U 위치는 랙째 복사할 때만 남긴다(사본이 원본과 같은 칸을 차지하지 않게)
    const { parent: _p, u, ...rest } = n;
    const copy: ArchyNode = { ...rest, id, layer, x: n.x + dx, y: n.y + dy };
    if (u && n.parent && clip.nodes.some((m) => m.id === n.parent)) copy.u = u;
    added.push(copy);
    next = { ...next, nodes: [...next.nodes, copy] };
  }
  const nodes = next.nodes.map((m) => {
    const i = added.findIndex((a) => a.id === m.id);
    if (i < 0) return m;
    const src = clip.nodes[i];
    const inClip = src.parent ? remap.get(src.parent) : undefined;
    const parent = inClip ?? (isGroup(m) ? undefined : containerAt(next, layer, m.x, m.y, new Set(added.map((a) => a.id)))?.id);
    return parent ? { ...m, parent } : m;
  });
  next = { ...next, nodes };
  for (const e of clip.edges) {
    const from = remap.get(e.from), to = remap.get(e.to);
    if (!from || !to) continue;
    next = { ...next, edges: [...next.edges, { ...e, id: newId(next, "e"), from, to }] };
  }
  // 붙인 결과 가운데 조각의 최상위(소속이 조각 안에 없는 것)만 고른 상태로 돌려준다
  const ids = clip.nodes.filter((n) => !n.parent || !remap.has(n.parent)).map((n) => remap.get(n.id)!);
  return { doc: next, ids };
}

export type AlignHow = "left" | "hcenter" | "right" | "top" | "vcenter" | "bottom";

/** 상자 기준 정렬 — 맨 왼쪽/가운데/오른쪽, 맨 위/가운데/아래 */
export function alignNodes(doc: ArchyDoc, ids: string[], how: AlignHow): ArchyDoc {
  const roots = topLevel(doc, ids);
  if (roots.length < 2) return doc;
  const boxes = roots.map((id) => box(nodeById(doc, id)!));
  const minX = Math.min(...boxes.map((b) => b.x0)), maxX = Math.max(...boxes.map((b) => b.x1));
  const minY = Math.min(...boxes.map((b) => b.y0)), maxY = Math.max(...boxes.map((b) => b.y1));
  const deltas: Record<string, { dx: number; dy: number }> = {};
  roots.forEach((id, i) => {
    const b = boxes[i];
    const d = { dx: 0, dy: 0 };
    if (how === "left") d.dx = minX - b.x0;
    else if (how === "right") d.dx = maxX - b.x1;
    else if (how === "hcenter") d.dx = snap((minX + maxX) / 2 - b.cx);
    else if (how === "top") d.dy = minY - b.y0;
    else if (how === "bottom") d.dy = maxY - b.y1;
    else d.dy = snap((minY + maxY) / 2 - b.cy);
    deltas[id] = d;
  });
  return moveEach(doc, deltas);
}

/** 가운데 점 간격을 고르게 — 양 끝은 그대로, 3개 이상일 때 */
export function distributeNodes(doc: ArchyDoc, ids: string[], axis: "x" | "y"): ArchyDoc {
  const roots = topLevel(doc, ids);
  if (roots.length < 3) return doc;
  const c = (id: string) => (axis === "x" ? box(nodeById(doc, id)!).cx : box(nodeById(doc, id)!).cy);
  const order = [...roots].sort((a, b) => c(a) - c(b));
  const first = c(order[0]), step = (c(order[order.length - 1]) - first) / (order.length - 1);
  const deltas: Record<string, { dx: number; dy: number }> = {};
  order.forEach((id, i) => {
    const d = snap(first + step * i - c(id));
    deltas[id] = axis === "x" ? { dx: d, dy: 0 } : { dx: 0, dy: d };
  });
  return moveEach(doc, deltas);
}
