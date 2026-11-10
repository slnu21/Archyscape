// 시나리오 기록 — 기록 중에 고르는 순서가 곧 흐름. 순수 함수(UI 는 ui/record.ts).

import { addBranch, addStep } from "./commands";
import { nodeById } from "./query";
import type { ArchyDoc } from "./types";

export type Pick = { type: "node" | "edge" | "link"; id: string };

export interface RecordResult {
  doc: ArchyDoc;
  /** 다음 단계의 출발점 */
  last: string | null;
  /** 단계가 생겼나 */
  added: boolean;
}

/**
 * 하나 고를 때마다:
 * - 요소: 출발점이 없으면 출발점으로만, 있으면 출발점 → 이 요소 단계(같은 요소면 그대로)
 * - 연결(같은 레이어)·관계(레이어 간): 그 선을 단계로(출발점이 도착 쪽이면 거꾸로 따라간다), 다음 출발점은 반대쪽 끝
 * 없는 요소·연결·시나리오는 그대로(fail-soft).
 */
export function recordPick(doc: ArchyDoc, scenarioId: string, last: string | null, pick: Pick): RecordResult {
  const same = { doc, last, added: false };
  if (!doc.scenarios.some((s) => s.id === scenarioId)) return same;
  if (pick.type === "node") {
    if (!nodeById(doc, pick.id)) return same;
    if (!last || !nodeById(doc, last)) return { doc, last: pick.id, added: false };
    if (last === pick.id) return same;
    return { doc: addStep(doc, scenarioId, { from: last, to: pick.id, label: "" }), last: pick.id, added: true };
  }
  const e = pick.type === "edge" ? doc.edges.find((x) => x.id === pick.id) : doc.links.find((x) => x.id === pick.id);
  if (!e) return same;
  const [from, to] = last === e.to ? [e.to, e.from] : [e.from, e.to];
  return { doc: addStep(doc, scenarioId, { from, to, label: "" }), last: to, added: true };
}

/**
 * Shift+고르기 — 마지막 단계와 **같은 출발점**에서 동시에 나가는 갈래를 더한다(병렬 흐름).
 * 요소면 출발점 → 그 요소, 연결·관계면 한쪽 끝이 출발점일 때 반대쪽 끝으로. 단계가 아직 없으면 보통 고르기와 같다.
 * 다음 단계의 출발점(last)은 그대로 — 주 갈래를 이어 간다.
 */
export function recordBranch(doc: ArchyDoc, scenarioId: string, last: string | null, pick: Pick): RecordResult {
  const same = { doc, last, added: false };
  const s = doc.scenarios.find((x) => x.id === scenarioId);
  if (!s) return same;
  const i = s.steps.length - 1;
  const st = s.steps[i];
  if (!st) return recordPick(doc, scenarioId, last, pick);
  let to: string | undefined;
  if (pick.type === "node") to = nodeById(doc, pick.id)?.id;
  else {
    const e = pick.type === "edge" ? doc.edges.find((x) => x.id === pick.id) : doc.links.find((x) => x.id === pick.id);
    to = e && (e.from === st.from ? e.to : e.to === st.from ? e.from : undefined);
  }
  if (!to) return same;
  const next = addBranch(doc, scenarioId, i, { from: st.from, to });
  return { doc: next, last, added: next !== doc };
}

/** 기록을 이어서 시작할 출발점 — 마지막 단계의 도착지(없으면 null) */
export const resumeFrom = (doc: ArchyDoc, scenarioId: string): string | null =>
  doc.scenarios.find((s) => s.id === scenarioId)?.steps.at(-1)?.to ?? null;
