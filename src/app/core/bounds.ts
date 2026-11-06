// 그림의 범위 — 이미지 내보내기·뷰어가 viewBox 를 정할 때. 순수 함수.

import { type AttrMode, MAX_ATTR_LINES, shownAttrs } from "./attrs";
import { FLOOR_H, FLOOR_W } from "./catalog";
import { box, isGroup, type Iso } from "./geometry";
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

/** 분해도 전체(레이어 n 장 + 왼쪽 레이어 이름 자리) */
export function explodeBounds(layerCount: number, iso: Iso): Rect {
  const x0 = -FLOOR_H * 0.866 * iso.scale - 190, x1 = FLOOR_W * 0.866 * iso.scale + 20;
  const y0 = -(Math.max(1, layerCount) - 1) * iso.gap - 50, y1 = (FLOOR_W + FLOOR_H) * 0.5 * iso.scale + 90;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export const viewBoxAttr = (r: Rect) => `${r.x} ${r.y} ${r.w} ${r.h}`;

/** 긴 변이 maxSide 를 넘지 않게 — PNG 픽셀 크기 */
export function pixelSize(r: Rect, scale: number, maxSide = 8192): { w: number; h: number } {
  const k = Math.min(scale, maxSide / Math.max(r.w, r.h));
  return { w: Math.max(1, Math.round(r.w * k)), h: Math.max(1, Math.round(r.h * k)) };
}
