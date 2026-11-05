// 랙 U 슬롯 — 랙(그룹) 안 장비의 높이 위치. 순수 함수.
// u.pos 는 아래에서부터 1 로 시작하는 시작 U, u.size 는 차지하는 U 수. 장비는 랙의 직계 자식이어야 한다.

import { nodeById } from "./query";
import type { ArchyDoc, ArchyNode } from "./types";

export const RACK_UNITS = 42;
export const MAX_RACK_UNITS = 60;

/** 종류별 기본 높이 */
const DEFAULT_SIZE: Record<string, number> = { server: 2, storage: 4, ups: 3, switch: 1, router: 1, firewall: 1, workstation: 4 };
export const defaultSize = (type: string) => DEFAULT_SIZE[type] ?? 1;

export const isRack = (n: ArchyNode | undefined): n is ArchyNode => n?.type === "rack";
export const rackUnits = (rack: ArchyNode) => rack.units ?? RACK_UNITS;

/** 랙에 들어 있는 장비(직계 자식) */
export const rackDevices = (doc: ArchyDoc, rackId: string) => doc.nodes.filter((n) => n.parent === rackId);

/** 노드가 들어 있는 랙 */
export function rackOf(doc: ArchyDoc, id: string): ArchyNode | undefined {
  const p = nodeById(doc, nodeById(doc, id)?.parent);
  return isRack(p) ? p : undefined;
}

const overlaps = (a: { pos: number; size: number }, b: { pos: number; size: number }) => a.pos < b.pos + b.size && b.pos < a.pos + a.size;

/** [pos, pos+size) 가 랙 안이고 다른 장비(except 제외)와 겹치지 않나 */
export function isFree(doc: ArchyDoc, rackId: string, pos: number, size: number, except?: string): boolean {
  const rack = nodeById(doc, rackId);
  if (!rack || !Number.isInteger(pos) || !Number.isInteger(size) || pos < 1 || size < 1 || pos + size - 1 > rackUnits(rack)) return false;
  return rackDevices(doc, rackId).every((d) => d.id === except || !d.u || !overlaps(d.u, { pos, size }));
}

/** 아래에서부터 처음 들어가는 자리 */
export function lowestFree(doc: ArchyDoc, rackId: string, size: number, except?: string): number | null {
  const rack = nodeById(doc, rackId);
  if (!rack) return null;
  for (let pos = 1; pos + size - 1 <= rackUnits(rack); pos++) if (isFree(doc, rackId, pos, size, except)) return pos;
  return null;
}

export type UProblem = { id: string; kind: "overlap"; with: string } | { id: string; kind: "out" };

/** 겹치거나 랙 높이를 벗어난 장비 — 파일을 손으로 고쳤거나 랙 높이를 줄였을 때 */
export function rackProblems(doc: ArchyDoc, rackId: string): UProblem[] {
  const rack = nodeById(doc, rackId);
  if (!rack) return [];
  const placed = rackDevices(doc, rackId).filter((d) => d.u);
  const out: UProblem[] = [];
  placed.forEach((d, i) => {
    if (d.u!.pos < 1 || d.u!.pos + d.u!.size - 1 > rackUnits(rack)) out.push({ id: d.id, kind: "out" });
    for (const e of placed.slice(i + 1)) if (overlaps(d.u!, e.u!)) out.push({ id: d.id, kind: "overlap", with: e.id });
  });
  return out;
}

const withU = (doc: ArchyDoc, id: string, u: ArchyNode["u"] | null): ArchyDoc => ({
  ...doc,
  nodes: doc.nodes.map((n) => {
    if (n.id !== id) return n;
    const { u: _old, ...rest } = n;
    return u ? { ...rest, u } : rest;
  }),
});

/** 장비의 U 위치를 정한다(null 이면 뺀다). 랙 안이 아니거나 자리가 없으면 무변경. */
export function setU(doc: ArchyDoc, id: string, u: { pos: number; size: number } | null): ArchyDoc {
  const n = nodeById(doc, id);
  const rack = rackOf(doc, id);
  if (!n || !rack) return doc;
  if (u === null) return n.u ? withU(doc, id, null) : doc;
  if (n.u?.pos === u.pos && n.u?.size === u.size) return doc;
  if (!isFree(doc, rack.id, u.pos, u.size, id)) return doc;
  return withU(doc, id, { pos: u.pos, size: u.size });
}

/** 아직 U 가 없는 장비를 아래부터 빈자리에 쌓는다(문서 순서대로). 자리가 없으면 그 장비는 건너뛴다. */
export function autoPlace(doc: ArchyDoc, rackId: string): ArchyDoc {
  let next = doc;
  for (const d of rackDevices(doc, rackId)) {
    if (d.u) continue;
    const size = defaultSize(d.type);
    const pos = lowestFree(next, rackId, size, d.id);
    if (pos !== null) next = withU(next, d.id, { pos, size });
  }
  return next;
}

/** 랙 높이 — 놓인 장비의 맨 위보다 낮출 수 없다 */
export function setRackUnits(doc: ArchyDoc, rackId: string, units: number): ArchyDoc {
  const rack = nodeById(doc, rackId);
  if (!isRack(rack) || !Number.isInteger(units)) return doc;
  const top = Math.max(0, ...rackDevices(doc, rackId).map((d) => (d.u ? d.u.pos + d.u.size - 1 : 0)));
  const v = Math.min(MAX_RACK_UNITS, Math.max(units, top, 1));
  if (v === rackUnits(rack)) return doc;
  return { ...doc, nodes: doc.nodes.map((n) => (n.id === rackId ? { ...n, units: v } : n)) };
}

/** "U12" 또는 "U12–13" */
export const uLabel = (u: { pos: number; size: number }) => (u.size > 1 ? `U${u.pos}–${u.pos + u.size - 1}` : `U${u.pos}`);
