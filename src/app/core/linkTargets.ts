// 레이어 간 관계를 걸 대상 — 바로 아래만이 아니라 아래 레이어 어디든(OS 위 Docker 처럼 레이어를 건너뛰는 경우). 순수 함수.

import { box } from "./geometry";
import { layerIndex, nodeById, nodesOfLayer } from "./query";
import type { ArchyDoc, ArchyNode, Layer } from "./types";

export interface LinkGroup {
  layer: Layer;
  index: number;
  nodes: ArchyNode[];
}

/** 이 요소가 관계를 걸 수 있는 아래 레이어 요소들 — 가까운 레이어부터, 비어 있는 레이어는 뺀다 */
export function linkTargets(doc: ArchyDoc, id: string): LinkGroup[] {
  const n = nodeById(doc, id);
  if (!n) return [];
  const li = layerIndex(doc, n.layer);
  const out: LinkGroup[] = [];
  for (let i = li - 1; i >= 0; i--) {
    const layer = doc.layers[i];
    const nodes = nodesOfLayer(doc, layer.id);
    if (nodes.length) out.push({ layer, index: i, nodes });
  }
  return out;
}

const area = (m: ArchyNode) => {
  const b = box(m);
  return (b.x1 - b.x0) * (b.y1 - b.y0);
};

/**
 * 기본 대상 — 아직 관계가 없는 것 중에서
 * 1) 가까운 레이어부터 이 요소 중심을 품은 가장 작은 요소(같은 자리에 쌓인 것)
 * 2) 없으면 가장 가까운 레이어에서 중심이 가장 가까운 요소
 */
export function defaultLinkTarget(doc: ArchyDoc, id: string): string | null {
  const n = nodeById(doc, id);
  if (!n) return null;
  const linked = new Set(doc.links.filter((l) => l.from === id).map((l) => l.to));
  const groups = linkTargets(doc, id).map((g) => ({ ...g, nodes: g.nodes.filter((m) => !linked.has(m.id)) })).filter((g) => g.nodes.length);
  if (!groups.length) return null;
  const c = box(n);
  const cx = (c.x0 + c.x1) / 2, cy = (c.y0 + c.y1) / 2;
  for (const g of groups) {
    const under = g.nodes.filter((m) => {
      const b = box(m);
      return cx >= b.x0 && cx <= b.x1 && cy >= b.y0 && cy <= b.y1;
    });
    if (under.length) return under.sort((a, b) => area(a) - area(b))[0].id;
  }
  const dist = (m: ArchyNode) => {
    const b = box(m);
    return Math.hypot((b.x0 + b.x1) / 2 - cx, (b.y0 + b.y1) / 2 - cy);
  };
  return [...groups[0].nodes].sort((a, b) => dist(a) - dist(b))[0].id;
}
