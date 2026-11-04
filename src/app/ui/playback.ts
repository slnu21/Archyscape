// 시나리오 재생 제어 — 단계 시작은 여기서, 점 애니메이션과 다음 단계 예약은 FlowDot 이 한다.

import { stepLayer } from "../core/scenario";
import { useEditor } from "../store/editor";

export function playStep(i: number) {
  const st = useEditor.getState();
  const sc = st.doc.scenarios.find((s) => s.id === st.scenario);
  const step = sc?.steps[i];
  if (!sc || !step) {
    st.set({ playing: false });
    return;
  }
  const layer = stepLayer(st.doc, step);
  st.set({ step: i, pulse: null, runToken: st.runToken + 1, ...(layer ? { layer } : {}) });
}

export function togglePlay() {
  const st = useEditor.getState();
  if (st.playing) {
    st.set({ playing: false });
    return;
  }
  const sc = st.doc.scenarios.find((s) => s.id === st.scenario);
  if (!sc || !sc.steps.length) return;
  st.set({ playing: true });
  playStep(st.step + 1 < sc.steps.length ? st.step + 1 : 0);
}

export function stepBy(d: 1 | -1) {
  const st = useEditor.getState();
  const sc = st.doc.scenarios.find((s) => s.id === st.scenario);
  if (!sc || !sc.steps.length) return;
  st.set({ playing: false });
  playStep(Math.max(0, Math.min(sc.steps.length - 1, st.step + d)));
}

export function resetPlayback() {
  useEditor.getState().set({ playing: false, step: -1, pulse: null });
}
