import { box, project, route, type Iso } from "./geometry";
import { layerIndex, nodeById } from "./query";
import type { ArchyDoc, Pt, Step } from "./types";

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

/** 단계가 지금 어떤 edge/link 를 따라가는지(강조용) — 방향 무관 */
export const stepTouches = (step: Step | null | undefined, a: string, b: string) =>
  !!step && ((step.from === a && step.to === b) || (step.from === b && step.to === a));
