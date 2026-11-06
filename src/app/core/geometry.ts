import { GRID, NODE_H, NODE_W, typeInfo } from "./catalog";
import type { ArchyDoc, ArchyNode, Pt } from "./types";

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  cx: number;
  cy: number;
}

export const isGroup = (n: ArchyNode) => !!typeInfo(n.type).group;
export const snap = (v: number, grid = GRID) => Math.round(v / grid) * grid;

export function box(n: ArchyNode): Box {
  if (isGroup(n)) {
    const w = n.w ?? 280, h = n.h ?? 180;
    return { x0: n.x, y0: n.y, x1: n.x + w, y1: n.y + h, cx: n.x + w / 2, cy: n.y + h / 2 };
  }
  // 일반 카드는 (x,y) 가 중심 — 크기는 기본 150×52, 위에 여러 개를 올리면 커진다(stack.ts)
  const w = n.w ?? NODE_W, h = n.h ?? NODE_H;
  return { x0: n.x - w / 2, y0: n.y - h / 2, x1: n.x + w / 2, y1: n.y + h / 2, cx: n.x, cy: n.y };
}

/**
 * 직교 라우팅. 한 축으로 겹치는 구간이 있으면 그 축의 직선, 없으면 간격이 넓은 축으로 Z 자.
 * 끝점은 상자 테두리에 붙는다.
 */
export function route(a: ArchyNode, b: ArchyNode): Pt[] {
  const A = box(a), B = box(b);
  const ox0 = Math.max(A.x0, B.x0), ox1 = Math.min(A.x1, B.x1);
  const oy0 = Math.max(A.y0, B.y0), oy1 = Math.min(A.y1, B.y1);
  if (ox1 - ox0 > 8) {
    const x = (ox0 + ox1) / 2;
    return B.cy > A.cy ? [[x, A.y1], [x, B.y0]] : [[x, A.y0], [x, B.y1]];
  }
  if (oy1 - oy0 > 8) {
    const y = (oy0 + oy1) / 2;
    return B.cx > A.cx ? [[A.x1, y], [B.x0, y]] : [[A.x0, y], [B.x1, y]];
  }
  const right = B.cx > A.cx, down = B.cy > A.cy;
  const gx = right ? B.x0 - A.x1 : A.x0 - B.x1;
  const gy = down ? B.y0 - A.y1 : A.y0 - B.y1;
  if (gx >= gy) {
    const sx = right ? A.x1 : A.x0, ex = right ? B.x0 : B.x1, mx = (sx + ex) / 2;
    return [[sx, A.cy], [mx, A.cy], [mx, B.cy], [ex, B.cy]];
  }
  const sy = down ? A.y1 : A.y0, ey = down ? B.y0 : B.y1, my = (sy + ey) / 2;
  return [[A.cx, sy], [A.cx, my], [B.cx, my], [B.cx, ey]];
}

export const pathD = (pts: Pt[]) => "M" + pts.map((p) => `${p[0]} ${p[1]}`).join(" L");

/** 폴리라인 위에서 길이 비율 t(0..1) 지점 */
export function pointAlong(pts: Pt[], t: number): Pt {
  if (pts.length === 0) return [0, 0];
  if (pts.length === 1) return pts[0];
  const seg: number[] = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    seg.push(l);
    total += l;
  }
  let d = Math.max(0, Math.min(1, t)) * total;
  for (let i = 0; i < seg.length; i++) {
    if (d <= seg[i] || i === seg.length - 1) {
      const r = seg[i] ? Math.min(1, d / seg[i]) : 1;
      return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * r, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * r];
    }
    d -= seg[i];
  }
  return pts[pts.length - 1];
}

/** 아이소메트릭 투영 — 레이어 i 는 gap 만큼 위로 뜬다. 분해도·네비게이터 공용. */
export interface Iso {
  scale: number;
  gap: number;
}
export function project(x: number, y: number, layerIndex: number, iso: Iso): Pt {
  return [(x - y) * 0.866 * iso.scale, (x + y) * 0.5 * iso.scale - layerIndex * iso.gap];
}
export function projectBox(b: Pick<Box, "x0" | "y0" | "x1" | "y1">, layerIndex: number, iso: Iso): Pt[] {
  return [
    project(b.x0, b.y0, layerIndex, iso),
    project(b.x1, b.y0, layerIndex, iso),
    project(b.x1, b.y1, layerIndex, iso),
    project(b.x0, b.y1, layerIndex, iso),
  ];
}
export const pointsAttr = (pts: Pt[]) => pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");

/** (x,y) 를 품는 가장 작은 그룹 — 같은 레이어에서, except(자기 자신·자손) 제외 */
export function containerAt(doc: ArchyDoc, layer: string, x: number, y: number, except: Set<string> = new Set()): ArchyNode | undefined {
  return doc.nodes
    .filter((g) => g.layer === layer && isGroup(g) && !except.has(g.id))
    .filter((g) => {
      const b = box(g);
      return x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1;
    })
    .sort((a, b) => area(a) - area(b))[0];
}
const area = (n: ArchyNode) => {
  const b = box(n);
  return (b.x1 - b.x0) * (b.y1 - b.y0);
};

export function descendants(doc: ArchyDoc, id: string): string[] {
  const out: string[] = [];
  const walk = (p: string) => {
    for (const n of doc.nodes) {
      if (n.parent === p && !out.includes(n.id)) {
        out.push(n.id);
        walk(n.id);
      }
    }
  };
  walk(id);
  return out;
}

/** 그리기 순서: 큰 그룹 → 작은 그룹 (안쪽이 위) */
export function groupsBySize(nodes: ArchyNode[]): ArchyNode[] {
  return nodes.filter(isGroup).sort((a, b) => area(b) - area(a));
}
