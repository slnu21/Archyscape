import type { ArchyDoc, ArchyNode, Layer } from "./types";

export const nodeById = (doc: ArchyDoc, id: string | null | undefined): ArchyNode | undefined =>
  id ? doc.nodes.find((n) => n.id === id) : undefined;

export const layerById = (doc: ArchyDoc, id: string): Layer | undefined => doc.layers.find((l) => l.id === id);

export const layerIndex = (doc: ArchyDoc, id: string) => doc.layers.findIndex((l) => l.id === id);

export const nodesOfLayer = (doc: ArchyDoc, layer: string) => doc.nodes.filter((n) => n.layer === layer);

/** 같은 레이어 연결 — from 노드의 레이어 기준 */
export const edgesOfLayer = (doc: ArchyDoc, layer: string) =>
  doc.edges.filter((e) => nodeById(doc, e.from)?.layer === layer);

/** 문서 전체에서 쓰인 id 를 보고 prefix-N 꼴의 새 id 를 만든다(결정적 — 테스트 가능) */
export function newId(doc: ArchyDoc, prefix: string): string {
  const used = new Set<string>([
    ...doc.layers.map((x) => x.id),
    ...doc.nodes.map((x) => x.id),
    ...doc.edges.map((x) => x.id),
    ...doc.links.map((x) => x.id),
    ...doc.scenarios.map((x) => x.id),
    ...(doc.types ?? []).map((x) => x.id),
  ]);
  let n = 1;
  while (used.has(`${prefix}-${n}`)) n++;
  return `${prefix}-${n}`;
}
