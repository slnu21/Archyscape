// 화면 틀(패널·레이어 지도) 배치 규칙 — 순수 함수.

/** 레이어 지도 자리: 아래 오른쪽·아래 왼쪽·위 오른쪽·위 왼쪽 */
export type NavPos = "br" | "bl" | "tr" | "tl";
export const NAV_POS: readonly NavPos[] = ["br", "bl", "tr", "tl"];
/** 레이어 지도 크기 — 작게·크게 */
export type NavSize = "s" | "l";

export const isNavPos = (v: unknown): v is NavPos => NAV_POS.includes(v as NavPos);

/** 끌어 놓은 점(무대 안 좌표)에서 가장 가까운 모서리 */
export function nearestCorner(x: number, y: number, w: number, h: number): NavPos {
  return `${y < h / 2 ? "t" : "b"}${x < w / 2 ? "l" : "r"}` as NavPos;
}

/** 속성 패널: 고정이면 늘 옆에 붙어 있고, 아니면 볼 것(선택·영향 분석·레이어 설정)이 있을 때만 캔버스 위에 뜬다 */
export function panelMode(p: { pinned: boolean; sel: boolean; impact: boolean; layer: boolean }): "dock" | "float" | null {
  if (p.pinned) return "dock";
  return p.sel || p.impact || p.layer ? "float" : null;
}
