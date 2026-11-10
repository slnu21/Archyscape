// 재생 배속 — 단추를 누를 때마다 다음 배속으로 돈다. 순수 함수.

export const SPEEDS = [0.5, 1, 1.5, 2] as const;
export type Speed = (typeof SPEEDS)[number];

export const isSpeed = (v: unknown): v is Speed => SPEEDS.includes(v as Speed);

/** 1 → 1.5 → 2 → 0.5 → 1 … 목록에 없는 값이면 1 */
export function nextSpeed(cur: number): Speed {
  const i = SPEEDS.indexOf(cur as Speed);
  return i < 0 ? 1 : SPEEDS[(i + 1) % SPEEDS.length];
}

/** 단추 글자 — "1×", "1.5×", "0.5×" */
export const speedLabel = (s: number) => `${s}×`;
