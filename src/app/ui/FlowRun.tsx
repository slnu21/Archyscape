import { useEffect, useRef } from "react";
import { pointAlong } from "../core/geometry";
import type { Pt } from "../core/types";

/** 한 단계 이동 · 레이어를 건너뛸 때 머무는 시간 · 단계 사이 쉼(1배속 기준 ms) */
export const MOVE_MS = 900;
export const HOP_MS = 450;
export const GAP_MS = 380;

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

export interface FlowRunProps {
  /** 점 하나에 경로 하나 — null 은 이 화면에서 그릴 경로가 없는 갈래(도착만 기다린다) */
  paths: (Pt[] | null)[];
  /** 점 반지름 */
  r: number;
  /** 바뀔 때마다 처음부터 다시 움직인다 */
  token: unknown;
  /** 배속(1 = 기본) */
  speed?: number;
  /** 모든 점이 도착하면 */
  onArrive: () => void;
  /** 첫 번째로 그릴 수 있는 점의 위치 — 매 프레임(화면 따라가기용) */
  onFrame?: (p: Pt) => void;
}

/** 흐름 점 — 스토어를 모른다. 앱(FlowDot)과 내보낸 뷰어가 같이 쓴다. 갈래가 여럿이면 점도 여럿이 동시에. */
export function FlowRun({ paths, r, token, speed = 1, onArrive, onFrame }: FlowRunProps) {
  const gRef = useRef<SVGGElement>(null);
  // 경로·콜백은 바뀌어도 애니메이션을 다시 시작하지 않는다 — token 만 다시 시작
  const live = useRef({ paths, onArrive, onFrame, speed });
  live.current = { paths, onArrive, onFrame, speed };

  useEffect(() => {
    const g = gRef.current;
    if (!g) return;
    const { paths: ps, speed: sp } = live.current;
    const k = sp > 0 ? sp : 1;
    let raf = 0;
    let timer = 0;
    const groups = [...g.querySelectorAll<SVGGElement>(":scope > g")];
    const drawn = ps.map((p, i) => (p && p.length ? { p, g: groups[i] } : null)).filter((x): x is { p: Pt[]; g: SVGGElement } => !!x && !!x.g);
    groups.forEach((x) => (x.style.display = "none"));
    const done = () => {
      groups.forEach((x) => (x.style.display = "none"));
      live.current.onArrive();
    };
    if (!drawn.length) {
      timer = window.setTimeout(done, HOP_MS / k);
    } else {
      for (const d of drawn) {
        d.g.style.display = "";
        const cs = d.g.querySelectorAll("circle");
        cs[0].setAttribute("r", String(r * 2.4));
        cs[1].setAttribute("r", String(r));
      }
      const t0 = performance.now();
      const dur = MOVE_MS / k;
      const frame = (now: number) => {
        const t = Math.min(1, (now - t0) / dur);
        drawn.forEach((d, i) => {
          const [x, y] = pointAlong(d.p, ease(t));
          d.g.querySelectorAll("circle").forEach((c) => {
            c.setAttribute("cx", String(x));
            c.setAttribute("cy", String(y));
          });
          if (i === 0) live.current.onFrame?.([x, y]);
        });
        if (t < 1) raf = requestAnimationFrame(frame);
        else done();
      };
      raf = requestAnimationFrame(frame);
    }
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [token, r]);

  return (
    <g ref={gRef} className="flowdot" pointerEvents="none">
      {paths.map((_, i) => (
        <g key={i} style={{ display: "none" }}>
          <circle className="dot-glow" />
          <circle className="dot" />
        </g>
      ))}
    </g>
  );
}
