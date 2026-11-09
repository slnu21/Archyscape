// 시나리오 ● 기록 — 켜져 있는 동안 편집 화면·분해도에서 고르는 것(요소·연결)이 차례로 단계가 된다.
// 고르는 경로(클릭·키보드·찾기)와 상관없이 선택이 바뀌는 것을 보고 기록한다.

import { create } from "zustand";
import { recordPick, resumeFrom } from "../core/record";
import { useEditor } from "../store/editor";

interface RecordState {
  /** 기록 중인 시나리오(null = 꺼짐) */
  scenario: string | null;
  /** 다음 단계의 출발점 */
  last: string | null;
}

export const useRecord = create<RecordState>(() => ({ scenario: null, last: null }));

/** 지금 시나리오에 이어서 기록 — 마지막 단계의 도착지가 출발점 */
export function startRecord() {
  const st = useEditor.getState();
  if (!st.scenario) return;
  const last = resumeFrom(st.doc, st.scenario);
  st.set({ playing: false, pulse: last });
  useRecord.setState({ scenario: st.scenario, last });
}

export function stopRecord() {
  if (!useRecord.getState().scenario) return;
  useRecord.setState({ scenario: null, last: null });
  useEditor.getState().set({ pulse: null });
}

export const recording = () => !!useRecord.getState().scenario;

/** 선택이 바뀔 때 기록 — 앱이 한 번 건다. 시나리오가 바뀌거나 사라지면(탭 전환 포함) 기록을 끝낸다. */
export function watchRecord(): () => void {
  return useEditor.subscribe((s, prev) => {
    const rec = useRecord.getState();
    if (!rec.scenario) return;
    if (s.scenario !== rec.scenario || !s.doc.scenarios.some((x) => x.id === rec.scenario) || s.playing) return stopRecord();
    if (s.sel === prev.sel || !s.sel || s.multi.length) return;
    const pick = s.sel;
    let last = rec.last;
    let added = false;
    s.apply((d) => {
      const r = recordPick(d, rec.scenario!, rec.last, pick);
      last = r.last;
      added = r.added;
      return r.doc;
    });
    useRecord.setState({ last });
    const steps = useEditor.getState().doc.scenarios.find((x) => x.id === rec.scenario)?.steps.length ?? 0;
    // 방금 고른 곳(다음 출발점)을 깜빡여 표시하고, 새 단계를 고른 단계로
    useEditor.getState().set({ pulse: last, ...(added ? { step: steps - 1 } : {}) });
  });
}
