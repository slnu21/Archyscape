// 쌓기 — 아래 요소(앵커)와 그 위에 놓인 요소들. 전부 순수 함수.
// - 따라오기: 아래 요소를 옮기면 그 위에 놓인 요소들(재귀)도 같이 옮긴다.
// - 키우기(B안): 일반 카드 앵커 위에 여러 개를 올리면 레이어별 격자로 놓고, 모자라면 앵커를 키운다(가운데 고정).
//   커진 요소는 자기 그룹(부모)과 자기 아래 앵커가 품도록 그쪽도 넓힌다 — 아래로 연쇄.

import { NODE_H, NODE_W } from "./catalog";
import { alignAllDrifts, alignToAnchor, directRiders, drifts, inside, placementLink } from "./drift";
import { box, descendants, isGroup, type Box } from "./geometry";
import { nodeById } from "./query";
import { moveMany } from "./selection";
import type { ArchyDoc, ArchyNode } from "./types";

/** 격자 바깥 여백 · 칸 사이 · 카드 앵커의 머리(이름 줄) · 그룹 제목줄 */
export const PAD = 10;
export const GAP = 10;
export const CARD_HEAD = NODE_H;
export const GROUP_HEAD = 34;

const ceil10 = (v: number) => Math.ceil(v / 10) * 10;
const size = (n: ArchyNode) => {
  const b = box(n);
  return { w: b.x1 - b.x0, h: b.y1 - b.y0 };
};

/** ids(와 그 그룹 자손)를 앵커로 그 위에 놓인 요소들 — 재귀, ids 자신은 빼고 */
export function followersOf(doc: ArchyDoc, ids: string[]): string[] {
  const seen = new Set(ids);
  const out: string[] = [];
  const queue = [...ids];
  while (queue.length) {
    const id = queue.shift()!;
    for (const base of [id, ...descendants(doc, id)])
      for (const r of directRiders(doc, base)) {
        if (seen.has(r.id)) continue;
        seen.add(r.id);
        out.push(r.id);
        queue.push(r.id);
      }
  }
  return out;
}

/** 옮기기 + 위에 놓인 요소들도 같이(followers 를 미리 구해 두면 끌기 중 매번 찾지 않는다) */
export function moveWithRiders(doc: ArchyDoc, ids: string[], dx: number, dy: number, followers = followersOf(doc, ids)): ArchyDoc {
  if (!dx && !dy) return doc;
  return moveMany(doc, [...ids, ...followers], dx, dy);
}

/** 소속을 바꾸지 않고 평행 이동(자손·위 요소 포함) — 격자 배치용. 벗어난 부모 그룹은 settle 이 넓힌다. */
function shiftWithRiders(doc: ArchyDoc, ids: string[], dx: number, dy: number): ArchyDoc {
  const all = new Set<string>();
  for (const id of [...ids, ...followersOf(doc, ids)]) for (const m of [id, ...descendants(doc, id)]) all.add(m);
  return { ...doc, nodes: doc.nodes.map((n) => (all.has(n.id) ? { ...n, x: n.x + dx, y: n.y + dy } : n)) };
}

/** 레이어별 격자에 필요한 앵커 크기 */
function needFor(riders: ArchyNode[]): { w: number; h: number } {
  if (!riders.length) return { w: 0, h: 0 };
  const rw = Math.max(...riders.map((r) => size(r).w)), rh = Math.max(...riders.map((r) => size(r).h));
  if (riders.length === 1) return { w: rw, h: rh };
  const cols = Math.ceil(Math.sqrt(riders.length)), rows = Math.ceil(riders.length / cols);
  return { w: cols * rw + (cols - 1) * GAP + 2 * PAD, h: CARD_HEAD + rows * rh + (rows - 1) * GAP + PAD };
}

/** 같은 레이어의 위 요소들을 앵커 안 격자 칸 중심으로 */
function cells(anchor: Box, riders: ArchyNode[]): { x: number; y: number }[] {
  if (riders.length === 1) return [{ x: anchor.cx, y: anchor.cy }];
  const rw = Math.max(...riders.map((r) => size(r).w)), rh = Math.max(...riders.map((r) => size(r).h));
  const cols = Math.ceil(Math.sqrt(riders.length));
  const gw = cols * rw + (cols - 1) * GAP;
  const left = anchor.cx - gw / 2, top = anchor.y0 + CARD_HEAD;
  return riders.map((_, i) => ({ x: Math.round(left + (i % cols) * (rw + GAP) + rw / 2), y: Math.round(top + Math.floor(i / cols) * (rh + GAP) + rh / 2) }));
}

/** 그룹이 상자 b 를 품도록 넓힌다(제목줄·여백 포함, 격자 10 바깥으로). 이미 품으면 그대로. */
function growGroupTo(doc: ArchyDoc, id: string, b: Box, pad = PAD, head = GROUP_HEAD): ArchyDoc {
  const g = nodeById(doc, id)!;
  const gb = box(g);
  const x0 = Math.min(gb.x0, Math.floor((b.x0 - pad) / 10) * 10), y0 = Math.min(gb.y0, Math.floor((b.y0 - head) / 10) * 10);
  const x1 = Math.max(gb.x1, ceil10(b.x1 + pad)), y1 = Math.max(gb.y1, ceil10(b.y1 + pad));
  if (x0 === gb.x0 && y0 === gb.y0 && x1 === gb.x1 && y1 === gb.y1) return doc;
  return { ...doc, nodes: doc.nodes.map((n) => (n.id === id ? { ...n, x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : n)) };
}

/**
 * 앵커 하나를 위 요소에 맞춘다.
 * - 일반 카드: 레이어마다 위 요소가 둘 이상이면 격자로 놓고(하나면 가운데), 모자라면 카드를 키운다(가운데 고정, 줄이지는 않음).
 * - 그룹: 위 요소 상자를 품도록 넓힌다(옮기지는 않음). 위의 그룹(랙 위 클러스터처럼 같은 크기로 겹쳐 그린 것)은 여백 없이 품는다.
 * 바뀐 게 없으면 같은 문서를 돌려준다.
 */
export function fitAnchor(doc: ArchyDoc, anchorId: string): ArchyDoc {
  const a = nodeById(doc, anchorId);
  if (!a) return doc;
  const riders = directRiders(doc, anchorId);
  if (isGroup(a)) {
    let next = doc;
    for (const r of riders) next = isGroup(r) ? growGroupTo(next, anchorId, box(r), 0, 0) : growGroupTo(next, anchorId, box(r));
    return next;
  }
  const byLayer = new Map<string, ArchyNode[]>();
  for (const r of riders.filter((r) => !isGroup(r))) byLayer.set(r.layer, [...(byLayer.get(r.layer) ?? []), r]);
  if (!byLayer.size) return doc;
  const cur = size(a);
  let w = cur.w, h = cur.h;
  for (const rs of byLayer.values()) {
    const need = needFor(rs);
    // 모자랄 때만 키운다(격자 10 으로 올림) — 기본 카드 위의 기본 카드 하나는 그대로
    if (need.w > w) w = ceil10(need.w);
    if (need.h > h) h = ceil10(need.h);
  }
  let next = doc;
  if (w !== cur.w || h !== cur.h) next = { ...next, nodes: next.nodes.map((n) => (n.id === anchorId ? { ...n, w, h } : n)) };
  const ab = box(nodeById(next, anchorId)!);
  for (const rs of byLayer.values()) {
    const at = cells(ab, rs);
    rs.forEach((r, i) => {
      const now = nodeById(next, r.id)!;
      const dx = at[i].x - now.x, dy = at[i].y - now.y;
      if (dx || dy) next = shiftWithRiders(next, [r.id], dx, dy);
    });
  }
  // 옮긴 위 요소의 부모 그룹(예: 클러스터)이 품도록 — 이 앵커는 다시 맞추지 않는다
  for (const rs of byLayer.values()) for (const r of rs) next = settle(next, r.id, new Set([anchorId]));
  return next;
}

/**
 * id 가 커졌거나 옮겨졌을 때 — 같은 레이어 부모 그룹이 품도록, 자기가 놓인 아래 앵커가 품도록(격자 포함) 넓힌다. 아래로 연쇄.
 */
export function settle(doc: ArchyDoc, id: string, seen = new Set<string>()): ArchyDoc {
  if (seen.has(id)) return doc;
  seen.add(id);
  let next = doc;
  const n = nodeById(next, id);
  if (!n) return doc;
  if (n.parent && nodeById(next, n.parent)) {
    const grown = growGroupTo(next, n.parent, box(n));
    if (grown !== next) next = settle(grown, n.parent, seen);
  }
  const l = placementLink(next, id);
  const a = l && nodeById(next, l.to);
  const me = nodeById(next, id)!;
  if (a && inside(me, a) && !seen.has(a.id)) {
    const fitted = fitAnchor(next, a.id);
    if (fitted !== next) next = settle(fitted, a.id, seen);
  }
  return next;
}

/** 앵커에 위 요소가 늘었을 때 — 격자·키우기 후 아래로 연쇄 */
export function fitStack(doc: ArchyDoc, anchorId: string): ArchyDoc {
  const fitted = fitAnchor(doc, anchorId);
  return fitted === doc ? doc : settle(fitted, anchorId);
}

/** "앵커에 맞추기" + 그 앵커 위가 붐비면 격자로 */
export function alignAndFit(doc: ArchyDoc, id: string): ArchyDoc {
  const anchor = placementLink(doc, id)?.to;
  const next = alignToAnchor(doc, id);
  return next !== doc && anchor ? fitStack(next, anchor) : next;
}

/** "모두 앵커에 맞추기" + 맞춘 앵커마다 격자 */
export function alignAllAndFit(doc: ArchyDoc, layer?: string): ArchyDoc {
  const anchors = [...new Set(drifts(doc, layer).map((d) => d.anchor))];
  let next = alignAllDrifts(doc, layer);
  for (const a of anchors) next = fitStack(next, a);
  return next;
}

/** 기본 카드 크기인가 */
export const isDefaultCard = (n: ArchyNode) => !isGroup(n) && (n.w ?? NODE_W) === NODE_W && (n.h ?? NODE_H) === NODE_H;
