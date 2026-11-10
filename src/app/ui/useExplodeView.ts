// 분해도 보기 상태 — 휠 확대 · 빈 곳 끌어 이동 · 빈 곳 두 번 = 맞춤. 앱(Explode)과 내보낸 뷰어가 같이 쓴다.

import { useEffect, useRef, useState } from "react";
import { followRect, panRect, viewBoxAttr, zoomRect, type Rect } from "../core/bounds";

/** 화면 점 → SVG 사용자 좌표 */
export function toUser(svg: SVGSVGElement, cx: number, cy: number): [number, number] {
  const m = svg.getScreenCTM();
  if (!m) return [cx, cy];
  const p = new DOMPoint(cx, cy).matrixTransform(m.inverse());
  return [p.x, p.y];
}

/** 요소·레이어 이름 위에서 누르면 끌지 않는다(클릭으로 고르기) */
const HIT = "[data-id], .elabel";
/** 따라가기 — 한 프레임에 남은 거리의 몇 할을 좇을지(1 이면 점이 늘 가운데, 작으면 부드럽게 늦게) */
const FOLLOW_K = 0.22;

export function useExplodeView(base: Rect) {
  /** null = 전체 맞춤. 실제 값은 vbRef — 따라가기는 React 를 거치지 않고 앞서 가므로 상태는 다시 그리기 신호로만 */
  const [, setVbState] = useState<Rect | null>(null);
  const vbRef = useRef<Rect | null>(null);
  const setVb = (u: Rect | null | ((cur: Rect | null) => Rect | null)) => {
    const next = typeof u === "function" ? u(vbRef.current) : u;
    vbRef.current = next;
    setVbState(next);
  };
  // 콜백 ref — 뷰어처럼 분해도 svg 가 나중에 나타나도 휠을 붙인다
  const [el, svgRef] = useState<SVGSVGElement | null>(null);
  /** 끄는 중(시작 사용자 좌표) · 실제로 움직였는지(움직였으면 클릭을 무시) */
  const drag = useRef<{ x: number; y: number; sx: number; sy: number; moved: boolean } | null>(null);
  const baseRef = useRef(base);
  baseRef.current = base;

  // 휠은 passive 가 아니어야 페이지 스크롤을 막는다
  useEffect(() => {
    if (!el) return;
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault();
      const [ux, uy] = toUser(el, ev.clientX, ev.clientY);
      const cur = vbRef.current ?? baseRef.current;
      setVb(zoomRect(cur, ux, uy, Math.exp(-ev.deltaY * 0.0015), baseRef.current));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [el]);

  const handlers = {
    onPointerDown: (ev: React.PointerEvent<SVGSVGElement>) => {
      if (ev.button !== 0 && ev.button !== 1) return;
      if (ev.button === 0 && (ev.target as Element).closest(HIT)) return;
      const [x, y] = toUser(ev.currentTarget, ev.clientX, ev.clientY);
      drag.current = { x, y, sx: ev.clientX, sy: ev.clientY, moved: false };
    },
    onPointerMove: (ev: React.PointerEvent<SVGSVGElement>) => {
      const d = drag.current;
      if (!d) return;
      if (!d.moved && Math.hypot(ev.clientX - d.sx, ev.clientY - d.sy) < 4) return;
      if (!d.moved) ev.currentTarget.setPointerCapture(ev.pointerId);
      d.moved = true;
      const [x, y] = toUser(ev.currentTarget, ev.clientX, ev.clientY);
      // 끄는 동안 viewBox 가 바뀌므로 시작점은 그대로 두고 차이만큼 옮긴다
      setVb((cur) => panRect(cur ?? baseRef.current, x - d.x, y - d.y));
    },
    onPointerUp: () => {
      // 클릭 판정은 onClick 에서 moved 를 본 뒤 지운다
      setTimeout(() => (drag.current = null), 0);
    },
  };

  /** 점 따라가기 — 확대해 둔 때만. 매 프레임 불리므로 React 를 거치지 않고 viewBox 를 바로 바꾸고, 잠시 멈추면 상태에 남긴다 */
  const commit = useRef(0);
  const follow = (p: [number, number]) => {
    const cur = vbRef.current;
    if (!cur || !el || drag.current) return;
    const next = followRect(cur, p, FOLLOW_K);
    vbRef.current = next;
    el.setAttribute("viewBox", viewBoxAttr(next));
    clearTimeout(commit.current);
    commit.current = window.setTimeout(() => setVbState(vbRef.current), 120);
  };

  return {
    svgRef,
    follow,
    el,
    /** 지금 보이는 범위(맞춤이면 base) */
    rect: vbRef.current ?? base,
    zoomed: !!vbRef.current,
    setVb,
    /** 방금 끌었으면 true — 클릭을 무시할 때 */
    dragged: () => !!drag.current?.moved,
    handlers: { ...handlers, onPointerCancel: handlers.onPointerUp },
  };
}
