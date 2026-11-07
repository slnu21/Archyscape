// 자동 정리 — 어수선하게 놓인 요소(CSV 로 많이 넣은 뒤 등)를 격자로. 전부 순수 함수.
// 위에 올라앉은 요소(VM·서비스)는 함께 옮기고, 소속 그룹은 바꾸지 않는다(그룹은 품도록 넓히거나 맞춘다).

import { box, isGroup } from "./geometry";
import { nodeById } from "./query";
import { GROUP_HEAD, PAD, settle, shiftWithRiders } from "./stack";
import type { ArchyDoc, ArchyNode } from "./types";

/** 격자 칸 사이 */
export const ARRANGE_GAP = 20;

const snap = (v: number) => Math.round(v / 10) * 10;
const ceil10 = (v: number) => Math.ceil(v / 10) * 10;

/** 읽는 순서(40px 줄 → 왼쪽부터) — 정리해도 대략 원래 차례가 남게 */
const reading = (a: ArchyNode, b: ArchyNode) => {
  const p = box(a), q = box(b);
  return Math.round(p.y0 / 40) - Math.round(q.y0 / 40) || p.x0 - q.x0;
};

/** n 개를 몇 열로 — 가로가 조금 넓게(화면 비율) */
export const gridCols = (n: number) => Math.max(1, Math.ceil(Math.sqrt(n * 1.6)));

interface Cell {
  w: number;
  h: number;
  cols: number;
  rows: number;
}

function cellOf(items: ArchyNode[]): Cell {
  const sizes = items.map((n) => box(n));
  const cols = Math.min(items.length, gridCols(items.length));
  return { w: Math.max(...sizes.map((b) => b.x1 - b.x0)), h: Math.max(...sizes.map((b) => b.y1 - b.y0)), cols, rows: Math.ceil(items.length / cols) };
}

/** 칸 i 의 왼쪽 위에 상자 왼쪽 위를 맞춘다(칸 안에서 가운데) */
function place(doc: ArchyDoc, items: ArchyNode[], c: Cell, left: number, top: number): ArchyDoc {
  let next = doc;
  items.forEach((n, i) => {
    const b = box(nodeById(next, n.id)!);
    const cx = left + (i % c.cols) * (c.w + ARRANGE_GAP) + c.w / 2;
    const cy = top + Math.floor(i / c.cols) * (c.h + ARRANGE_GAP) + c.h / 2;
    const dx = snap(cx - b.cx), dy = snap(cy - b.cy);
    if (dx || dy) next = shiftWithRiders(next, [n.id], dx, dy);
  });
  return next;
}

/**
 * 고른 요소들을 격자로 — 지금 차지한 영역의 왼쪽 위부터, 읽는 순서대로. 같은 레이어의 최상위(서로의 자손이 아닌)만.
 * 둘 미만이면 그대로. 벗어난 부모 그룹은 품도록 넓힌다.
 */
export function arrangeGrid(doc: ArchyDoc, ids: string[]): ArchyDoc {
  const set = new Set(ids);
  const items = ids
    .map((id) => nodeById(doc, id))
    .filter((n): n is ArchyNode => !!n)
    .filter((n) => {
      // 고른 그룹 안에 든 것은 그룹과 함께 움직이므로 뺀다
      for (let p = n.parent; p; p = nodeById(doc, p)?.parent) if (set.has(p)) return false;
      return true;
    })
    .sort(reading);
  if (items.length < 2 || new Set(items.map((n) => n.layer)).size > 1) return doc;
  const c = cellOf(items);
  const bs = items.map((n) => box(n));
  let next = place(doc, items, c, snap(Math.min(...bs.map((b) => b.x0))), snap(Math.min(...bs.map((b) => b.y0))));
  for (const n of items) next = settle(next, n.id);
  return next;
}

/**
 * 그룹(랙·구역) 안을 정리 — 직속 요소를 제목줄 아래 격자로 놓고, 그룹 크기를 거기에 맞춘다(줄이기도).
 * 직속 요소가 없으면 그대로. 그룹이 커지면 그 부모도 품도록 넓힌다.
 */
export function arrangeInside(doc: ArchyDoc, groupId: string): ArchyDoc {
  const g = nodeById(doc, groupId);
  if (!g || !isGroup(g)) return doc;
  const items = doc.nodes.filter((n) => n.parent === groupId).sort(reading);
  if (!items.length) return doc;
  const c = cellOf(items);
  const gb = box(g);
  let next = place(doc, items, c, gb.x0 + PAD + 10, gb.y0 + GROUP_HEAD);
  const w = ceil10(2 * (PAD + 10) + c.cols * c.w + (c.cols - 1) * ARRANGE_GAP);
  const h = ceil10(GROUP_HEAD + c.rows * c.h + (c.rows - 1) * ARRANGE_GAP + PAD + 10);
  next = { ...next, nodes: next.nodes.map((n) => (n.id === groupId ? { ...n, w, h } : n)) };
  return settle(next, groupId);
}

/** 정리할 것이 있나(단추를 켤지) */
export const canArrangeInside = (doc: ArchyDoc, id: string) => {
  const g = nodeById(doc, id);
  return !!g && isGroup(g) && doc.nodes.some((n) => n.parent === id);
};
