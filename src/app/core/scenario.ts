import { box, project, route, type Iso } from "./geometry";
import { layerIndex, nodeById } from "./query";
import type { ArchyDoc, Branch, Pt, Step } from "./types";

export type ResolvedStep =
  | { kind: "same"; layer: string; from: string; to: string }
  | { kind: "cross"; fromLayer: string; toLayer: string; from: string; to: string }
  | { kind: "invalid"; reason: string };

/** 단계가 같은 레이어 이동인지, 레이어 사이 이동인지 판정. 지워진 요소를 가리키면 invalid(fail-soft). */
export function resolveStep(doc: ArchyDoc, step: Step): ResolvedStep {
  const a = nodeById(doc, step.from), b = nodeById(doc, step.to);
  if (!a || !b) return { kind: "invalid", reason: "없는 요소를 가리킵니다" };
  if (a.id === b.id) return { kind: "invalid", reason: "출발과 도착이 같습니다" };
  if (a.layer === b.layer) return { kind: "same", layer: a.layer, from: a.id, to: b.id };
  return { kind: "cross", fromLayer: a.layer, toLayer: b.layer, from: a.id, to: b.id };
}

/** 편집 화면(평면) 경로. 레이어 간 이동은 평면 경로가 없으므로 null. */
export function flatPath(doc: ArchyDoc, step: Step): Pt[] | null {
  const r = resolveStep(doc, step);
  if (r.kind !== "same") return null;
  return route(nodeById(doc, r.from)!, nodeById(doc, r.to)!);
}

/** 분해도(투영) 경로 — 같은 레이어면 라우팅 경로를 투영, 레이어 간이면 두 중심을 잇는 직선 */
export function isoPath(doc: ArchyDoc, step: Step, iso: Iso): Pt[] | null {
  const r = resolveStep(doc, step);
  if (r.kind === "invalid") return null;
  const a = nodeById(doc, r.from)!, b = nodeById(doc, r.to)!;
  if (r.kind === "same") {
    const li = layerIndex(doc, r.layer);
    return route(a, b).map(([x, y]) => project(x, y, li, iso));
  }
  return [centerIso(doc, a.id, iso), centerIso(doc, b.id, iso)];
}

export function centerIso(doc: ArchyDoc, id: string, iso: Iso): Pt {
  const n = nodeById(doc, id)!;
  const b = box(n);
  return project(b.cx, b.cy, layerIndex(doc, n.layer), iso);
}

/** 재생할 때 보여 줄 레이어 — 같은 레이어 이동이면 그 레이어, 레이어 간 이동이면 도착 레이어 */
export function stepLayer(doc: ArchyDoc, step: Step): string | null {
  const r = resolveStep(doc, step);
  if (r.kind === "invalid") return null;
  return r.kind === "same" ? r.layer : r.toLayer;
}

/** 다음 재생 단계 — 끝이면 null */
export const nextStep = (count: number, current: number) => (current + 1 < count ? current + 1 : null);

/** 단계의 갈래 전부 — 주 갈래가 먼저, 그다음 동시 갈래(also) */
export const branchesOf = (step: Step): Branch[] => [{ from: step.from, to: step.to }, ...(step.also ?? [])];

/** 단계가 지금 어떤 edge/link 를 따라가는지(강조용) — 방향 무관, 갈래 전부 */
export const stepTouches = (step: Step | null | undefined, a: string, b: string) =>
  !!step && branchesOf(step).some((x) => (x.from === a && x.to === b) || (x.from === b && x.to === a));

/** 도착 표시(깜빡임) 대상 — 주 갈래가 도착했으면(pulse = 주 도착지) 모든 갈래의 도착지 */
export const pulseHits = (step: Step | null | undefined, pulse: string | null | undefined, id: string) =>
  !!pulse && (pulse === id || (!!step && step.to === pulse && (step.also ?? []).some((b) => b.to === id)));

/**
 * 한 단계의 점 경로 — 갈래마다 하나(주 갈래가 먼저).
 * 편집 화면(shown = 보이는 레이어)은 그 레이어 안 이동만 그리고 나머지는 null(도착만 기다린다),
 * 분해도(iso)는 모든 갈래를 그린다.
 */
export function stepPaths(doc: ArchyDoc, step: Step, view: { shown: string } | { iso: Iso }): (Pt[] | null)[] {
  return branchesOf(step).map((b) => {
    const s = { ...b, label: "" };
    if ("iso" in view) return isoPath(doc, s, view.iso);
    const r = resolveStep(doc, s);
    return r.kind === "same" && r.layer === view.shown ? flatPath(doc, s) : null;
  });
}

/** 다른 레이어로 가는 동시 갈래 — 편집 화면(한 레이어만 보임)에서 레이어 지도에 표시. 레이어 id → 갈래 수 */
export function offLayerBranches(doc: ArchyDoc, step: Step | null | undefined, shown: string): Map<string, number> {
  const out = new Map<string, number>();
  for (const b of step?.also ?? []) {
    const L = stepLayer(doc, { ...b, label: "" });
    if (L && L !== shown) out.set(L, (out.get(L) ?? 0) + 1);
  }
  return out;
}
