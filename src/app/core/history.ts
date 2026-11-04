// undo/redo 스택 — 값 그대로 쌓는다(문서는 불변 객체라 구조 공유로 가볍다).

export interface History<T> {
  past: T[];
  present: T;
  future: T[];
}

export const LIMIT = 200;

export const createHistory = <T>(present: T): History<T> => ({ past: [], present, future: [] });

/** 새 상태를 쌓는다. 같은 참조면(무변경 명령) 그대로. */
export function push<T>(h: History<T>, next: T): History<T> {
  if (next === h.present) return h;
  const past = [...h.past, h.present];
  if (past.length > LIMIT) past.shift();
  return { past, present: next, future: [] };
}

/** 현재 상태를 덮어쓴다(되돌릴 지점을 늘리지 않음) — 글자 입력처럼 잇단 같은 편집을 한 번으로 묶을 때 */
export function replace<T>(h: History<T>, next: T): History<T> {
  if (next === h.present) return h;
  return { past: h.past, present: next, future: [] };
}

export function undo<T>(h: History<T>): History<T> {
  if (!h.past.length) return h;
  return { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] };
}

export function redo<T>(h: History<T>): History<T> {
  if (!h.future.length) return h;
  return { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) };
}
