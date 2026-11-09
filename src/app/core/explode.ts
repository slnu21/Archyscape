// 분해도 배치 — 판(평면) 크기와 레이어 간격. 순수 함수.
// 판을 바닥 전체가 아니라 요소가 있는 범위에 맞추고, 간격을 판 깊이에 비례시켜 위 판이 아래 요소를 덮지 않게 한다.

import { FLOOR_H, FLOOR_W } from "./catalog";
import { box, type Iso } from "./geometry";
import type { ArchyDoc } from "./types";

export interface Plane {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface ExplodeGeo {
  iso: Iso;
  /** 모든 레이어가 같은 크기로 쓰는 판(월드 좌표) */
  plane: Plane;
}

/** 판 깊이(투영 후 세로) 대비 레이어 간격 — 1 이면 전혀 겹치지 않는다 */
export const GAP_RATIO = 0.62;
/** 요소 바깥 여백(월드 좌표) */
export const PLANE_PAD = 50;

/** 요소들을 감싸는 판 — 요소가 없으면 바닥 전체 */
export function explodePlane(doc: ArchyDoc, pad = PLANE_PAD): Plane {
  if (!doc.nodes.length) return { x0: 0, y0: 0, x1: FLOOR_W, y1: FLOOR_H };
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const n of doc.nodes) {
    const b = box(n);
    x0 = Math.min(x0, b.x0);
    y0 = Math.min(y0, b.y0);
    x1 = Math.max(x1, b.x1);
    y1 = Math.max(y1, b.y1);
  }
  return { x0: x0 - pad, y0: y0 - pad, x1: x1 + pad, y1: y1 + pad };
}

/** 판을 투영했을 때의 세로 길이 */
export const planeDepth = (p: Plane, scale: number) => (p.x1 - p.x0 + (p.y1 - p.y0)) * 0.5 * scale;

const cache = new WeakMap<ArchyDoc, Map<string, ExplodeGeo>>();

/** 이 문서의 분해도 배치. base.gap 은 최소 간격. 같은 문서 객체면 다시 계산하지 않는다(재생 점이 매 단계 부름). */
export function explodeGeo(doc: ArchyDoc, base: Iso): ExplodeGeo {
  const key = `${base.scale}:${base.gap}`;
  let m = cache.get(doc);
  const hit = m?.get(key);
  if (hit) return hit;
  const plane = explodePlane(doc);
  const gap = Math.max(base.gap, Math.round(planeDepth(plane, base.scale) * GAP_RATIO));
  const geo = { iso: { scale: base.scale, gap }, plane };
  if (!m) cache.set(doc, (m = new Map()));
  m.set(key, geo);
  return geo;
}
