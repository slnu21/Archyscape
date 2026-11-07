import type { ArchyDoc, ArchyNode, Layer, Link } from "./types";

// 찾기 색인 — 문서는 바뀌지 않는 값이라 배열마다 한 번 만든다(길이가 달라지면 다시: 테스트가 배열에 push 하는 경우).
// 요소 수천 개에서 nodeById·placementLink 가 매번 전체를 훑으면 끌기 한 프레임에 수백만 번이 된다.
const nodeIdx = new WeakMap<ArchyNode[], { len: number; map: Map<string, ArchyNode> }>();
const linkIdx = new WeakMap<Link[], { len: number; map: Map<string, Link[]> }>();

export function nodeById(doc: ArchyDoc, id: string | null | undefined): ArchyNode | undefined {
  if (!id) return undefined;
  let c = nodeIdx.get(doc.nodes);
  if (!c || c.len !== doc.nodes.length) {
    const map = new Map<string, ArchyNode>();
    // 같은 id 가 둘이면 앞의 것(find 와 같게)
    for (const n of doc.nodes) if (!map.has(n.id)) map.set(n.id, n);
    c = { len: doc.nodes.length, map };
    nodeIdx.set(doc.nodes, c);
  }
  return c.map.get(id);
}

/** id 에서 나가는 레이어 간 관계(문서 순서) */
export function linksFrom(doc: ArchyDoc, id: string): Link[] {
  let c = linkIdx.get(doc.links);
  if (!c || c.len !== doc.links.length) {
    const map = new Map<string, Link[]>();
    for (const l of doc.links) map.set(l.from, [...(map.get(l.from) ?? []), l]);
    c = { len: doc.links.length, map };
    linkIdx.set(doc.links, c);
  }
  return c.map.get(id) ?? [];
}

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
