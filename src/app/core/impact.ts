import type { ArchyDoc } from "./types";

/**
 * 영향 분석 — id 가 멈추면 함께 멈추는 요소(자기 자신 포함).
 * 전파: 자식(parent) · 의존하는 link 의 from · 나가는 power edge 의 to. ADR 0002.
 */
export function impactOf(doc: ArchyDoc, id: string): Set<string> {
  const out = new Set([id]);
  const queue = [id];
  const add = (x: string) => {
    if (!out.has(x)) {
      out.add(x);
      queue.push(x);
    }
  };
  while (queue.length) {
    const c = queue.shift()!;
    for (const n of doc.nodes) if (n.parent === c) add(n.id);
    for (const l of doc.links) if (l.to === c) add(l.from);
    for (const e of doc.edges) if (e.kind === "power" && e.from === c) add(e.to);
  }
  return out;
}
