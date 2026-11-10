import { useMemo } from "react";
import { explodeGeo } from "../core/explode";
import { nextStep, stepPaths } from "../core/scenario";
import type { Pt } from "../core/types";
import { useEditor } from "../store/editor";
import { FlowRun, GAP_MS } from "./FlowRun";
import { playStep } from "./playback";
import { useSession } from "./session";
import { EXPLODE_ISO } from "./theme";

/** 재생 중인 단계의 흐름 점(앱). runToken 이 바뀔 때마다 한 단계를 움직이고, 재생 중이면 다음 단계를 예약한다. */
export function FlowDot({ mode, onFrame }: { mode: "edit" | "explode"; onFrame?: (p: Pt) => void }) {
  const runToken = useEditor((s) => s.runToken);
  const speed = useSession((s) => s.playSpeed);
  const paths = useMemo(() => {
    const st = useEditor.getState();
    const step = st.doc.scenarios.find((s) => s.id === st.scenario)?.steps[st.step];
    if (!step) return [];
    // 편집 화면은 재생이 고른 레이어(주 갈래)만 — 다른 레이어 갈래는 레이어 지도에 표시
    return stepPaths(st.doc, step, mode === "edit" ? { shown: st.layer } : { iso: explodeGeo(st.doc, EXPLODE_ISO).iso });
  }, [runToken, mode]);

  const arrive = () => {
    const now = useEditor.getState();
    const step = now.doc.scenarios.find((s) => s.id === now.scenario)?.steps[now.step];
    if (!step) return;
    now.set({ pulse: step.to });
    if (!now.playing) return;
    const token = now.runToken;
    window.setTimeout(() => {
      const cur = useEditor.getState();
      // 그 사이 멈췄거나 다른 단계로 갔으면 예약을 버린다
      if (!cur.playing || cur.runToken !== token) return;
      const sc = cur.doc.scenarios.find((s) => s.id === cur.scenario);
      const nx = sc ? nextStep(sc.steps.length, cur.step) : null;
      if (nx === null) cur.set({ playing: false });
      else playStep(nx);
    }, GAP_MS / speed);
  };

  if (!paths.length) return null;
  return <FlowRun paths={paths} r={mode === "edit" ? 6 : 4.5} token={`${runToken}:${mode}`} speed={speed} onArrive={arrive} onFrame={onFrame} />;
}
