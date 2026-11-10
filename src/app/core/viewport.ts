// 무한 캔버스 뷰포트 계산 — 화면 좌표 ↔ 월드 좌표. view = translate(x,y) scale(k).

export interface View {
  x: number;
  y: number;
  k: number;
}

export const MIN_ZOOM = 0.2;
export const MAX_ZOOM = 3;

export const toWorld = (v: View, sx: number, sy: number) => ({ x: (sx - v.x) / v.k, y: (sy - v.y) / v.k });

/** 화면 점(mx,my)을 고정한 채 배율을 k2 로 */
export function zoomAt(v: View, mx: number, my: number, k2: number): View {
  const k = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, k2));
  return { k, x: mx - ((mx - v.x) * k) / v.k, y: my - ((my - v.y) * k) / v.k };
}

/**
 * 월드 사각형이 화면(w×h)에 들어오도록. pad = {left,top,right,bottom} 화면 여백
 * (오버레이 — 네비게이터·타임라인 — 를 피한다).
 */
export function fit(
  rect: { x: number; y: number; w: number; h: number },
  screen: { w: number; h: number },
  pad = { left: 16, top: 60, right: 16, bottom: 16 },
): View {
  const aw = Math.max(1, screen.w - pad.left - pad.right);
  const ah = Math.max(1, screen.h - pad.top - pad.bottom);
  const k = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.min(aw / rect.w, ah / rect.h)));
  return { k, x: pad.left + (aw - rect.w * k) / 2 - rect.x * k, y: pad.top + (ah - rect.h * k) / 2 - rect.y * k };
}

/** 월드 상자의 오른쪽 끝이 화면 폭 visW(뜬 패널 왼쪽) 안에 들도록 가로로만 옮긴다 — 이미 보이면 같은 view */
export function revealX(v: View, b: { x0: number; x1: number }, visW: number, margin = 24): View {
  const s0 = b.x0 * v.k + v.x, s1 = b.x1 * v.k + v.x;
  if (s1 <= visW - margin) return v;
  let dx = visW - margin - s1;
  // 상자가 보이는 폭보다 넓으면 왼쪽 끝을 맞춘다
  if (s0 + dx < margin) dx = margin - s0;
  return { ...v, x: Math.round(v.x + dx) };
}

/** 월드 상자가 화면(w×h)에서 완전히 벗어났는지 — 조금이라도 보이면 false */
export function offscreen(v: View, b: { x0: number; y0: number; x1: number; y1: number }, stage: { w: number; h: number }): boolean {
  return b.x1 * v.k + v.x < 0 || b.x0 * v.k + v.x > stage.w || b.y1 * v.k + v.y < 0 || b.y0 * v.k + v.y > stage.h;
}
