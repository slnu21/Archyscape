// 그림의 범위 — 이미지 내보내기·뷰어가 viewBox 를 정할 때. 순수 함수.

import { type AttrMode, MAX_ATTR_LINES, shownAttrs } from "./attrs";
import { FLOOR_H, FLOOR_W } from "./catalog";
import type { ExplodeGeo } from "./explode";
import { box, isGroup } from "./geometry";
import { nodesOfLayer } from "./query";
import type { ArchyDoc } from "./types";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** 카드 아래 속성 줄이 차지하는 높이(그룹은 안쪽에 그려서 0) */
export function attrsHeight(n: Parameters<typeof shownAttrs>[0] & Parameters<typeof isGroup>[0], mode: AttrMode): number {
  if (isGroup(n)) return 0;
  const k = shownAttrs(n, mode).length;
  return k ? Math.min(k, MAX_ATTR_LINES + 1) * 12 + 4 : 0;
}

/** 한 레이어 요소들을 감싸는 사각형 + 여백(카드 아래 속성 줄 포함). 비었으면 바닥 전체. */
export function layerBounds(doc: ArchyDoc, layer: string, pad = 40, attrMode: AttrMode = "hover"): Rect {
  const nodes = nodesOfLayer(doc, layer);
  if (!nodes.length) return { x: -pad, y: -pad, w: FLOOR_W + pad * 2, h: FLOOR_H + pad * 2 };
  const bs = nodes.map((n) => {
    const b = box(n);
    return { ...b, y1: b.y1 + attrsHeight(n, attrMode) };
  });
  const x0 = Math.min(...bs.map((b) => b.x0)) - pad, y0 = Math.min(...bs.map((b) => b.y0)) - pad;
  const x1 = Math.max(...bs.map((b) => b.x1)) + pad, y1 = Math.max(...bs.map((b) => b.y1)) + pad;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** 분해도 전체(레이어 n 장 + 왼쪽 레이어 이름 자리) — 판·간격은 explodeGeo */
export function explodeBounds(layerCount: number, geo: ExplodeGeo): Rect {
  const { plane: p, iso } = geo;
  const k = 0.866 * iso.scale;
  const x0 = (p.x0 - p.y1) * k - 190, x1 = (p.x1 - p.y0) * k + 20;
  const y0 = (p.x0 + p.y0) * 0.5 * iso.scale - (Math.max(1, layerCount) - 1) * iso.gap - 50, y1 = (p.x1 + p.y1) * 0.5 * iso.scale + 90;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** viewBox 를 (ux,uy) 를 고정점으로 factor 배 확대(factor>1 = 가까이). base 대비 1/8 ~ 1.5 배 너비로 묶는다. */
export function zoomRect(r: Rect, ux: number, uy: number, factor: number, base: Rect): Rect {
  const w = Math.min(base.w * 1.5, Math.max(base.w / 8, r.w / factor));
  const k = w / r.w;
  return { x: ux - (ux - r.x) * k, y: uy - (uy - r.y) * k, w, h: r.h * k };
}

/** viewBox 를 사용자 좌표로 (dx,dy) 만큼 끌기(그림이 따라 움직이도록 반대로) */
export const panRect = (r: Rect, dx: number, dy: number): Rect => ({ ...r, x: r.x - dx, y: r.y - dy });

/** 점 따라가기 — 보이는 범위의 가운데를 p 쪽으로 k(0–1)만큼 옮긴다. k = 1 이면 p 가 정확히 가운데. 크기는 그대로. */
export function followRect(r: Rect, p: [number, number], k = 1): Rect {
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  return { ...r, x: r.x + (p[0] - cx) * k, y: r.y + (p[1] - cy) * k };
}

export const viewBoxAttr = (r: Rect) => `${r.x} ${r.y} ${r.w} ${r.h}`;

/** 긴 변이 maxSide 를 넘지 않게 — PNG 픽셀 크기 */
export function pixelSize(r: Rect, scale: number, maxSide = 8192): { w: number; h: number } {
  const k = Math.min(scale, maxSide / Math.max(r.w, r.h));
  return { w: Math.max(1, Math.round(r.w * k)), h: Math.max(1, Math.round(r.h * k)) };
}
