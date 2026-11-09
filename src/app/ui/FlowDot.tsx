import { useEffect, useRef } from "react";
import { explodeGeo } from "../core/explode";
import { pointAlong } from "../core/geometry";
import { flatPath, isoPath, nextStep } from "../core/scenario";
import type { Pt } from "../core/types";
import { useEditor } from "../store/editor";
import { EXPLODE_ISO } from "./theme";
import { playStep } from "./playback";

const MOVE_MS = 900;
const HOP_MS = 450;
const GAP_MS = 380;

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/** 재생 중인 단계의 흐름 점. runToken 이 바뀔 때마다 한 단계를 움직이고, 재생 중이면 다음 단계를 예약한다. */
export function FlowDot({ mode }: { mode: "edit" | "explode" }) {
  const runToken = useEditor((s) => s.runToken);
  const gRef = useRef<SVGGElement>(null);

  useEffect(() => {
    const st = useEditor.getState();
    const sc = st.doc.scenarios.find((s) => s.id === st.scenario);
    const step = sc?.steps[st.step];
    const g = gRef.current;
    if (!sc || !step || !g) return;
    const pts: Pt[] | null = mode === "edit" ? flatPath(st.doc, step) : isoPath(st.doc, step, explodeGeo(st.doc, EXPLODE_ISO).iso);
    const r = mode === "edit" ? 6 : 4.5;
    let raf = 0;
    let timer = 0;
    const circles = g.querySelectorAll("circle");

    const arrive = () => {
      g.style.display = "none";
      const now = useEditor.getState();
      now.set({ pulse: step.to });
      if (!now.playing) return;
      timer = window.setTimeout(() => {
        const cur = useEditor.getState();
        if (!cur.playing) return;
        const nx = nextStep(sc.steps.length, cur.step);
        if (nx === null) cur.set({ playing: false });
        else playStep(nx);
      }, GAP_MS);
    };

    if (!pts) {
      // 편집 화면의 레이어 간 이동 — 평면 경로가 없으니 도착 레이어로 넘어간 뒤 도착 표시만
      g.style.display = "none";
      timer = window.setTimeout(arrive, HOP_MS);
    } else {
      g.style.display = "";
      circles[0].setAttribute("r", String(r * 2.4));
      circles[1].setAttribute("r", String(r));
      const t0 = performance.now();
      const frame = (now: number) => {
        const t = Math.min(1, (now - t0) / MOVE_MS);
        const [x, y] = pointAlong(pts, ease(t));
        circles.forEach((c) => {
          c.setAttribute("cx", String(x));
          c.setAttribute("cy", String(y));
        });
        if (t < 1) raf = requestAnimationFrame(frame);
        else arrive();
      };
      raf = requestAnimationFrame(frame);
    }
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [runToken, mode]);

  return (
    <g ref={gRef} className="flowdot" style={{ display: "none" }} pointerEvents="none">
      <circle className="dot-glow" />
      <circle className="dot" />
    </g>
  );
}
