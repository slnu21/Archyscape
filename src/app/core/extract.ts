// 상세 파일로 떼어 내기 — 고른 요소(구역·랙 등)와 그 안·그 위에 쌓인 것을 새 문서로 옮긴다. 순수 함수.
// 사용자 결정(6차): 쌓인 것까지 함께 옮기고(a), 경계를 넘는 선은 원래 문서에 남은 상자로 다시 잇는다.
// 고른 요소 자신은 양쪽에 남는다 — 원래 문서에서는 상세 파일(ref)이 걸린 상자, 새 문서에서는 맨 아래 받침.

import { isGroup } from "./geometry";
import type { ArchyDoc, ArchyNode, Edge, Link, LinkKind, Scenario } from "./types";

/** 함께 옮기는 관계 — 그 위에 "올라앉은" 것(실행·설치·저장 위치). 이용(uses)·업링크는 쓰는 사이일 뿐이라 끌어오지 않고 다시 잇는다 */
export const STACK_KINDS: readonly LinkKind[] = ["runs-on", "located-in", "stored-on"];

export interface ExtractResult {
  /** 원래 문서(옮긴 것을 빼고, 선을 다시 이은 것) — ref 는 부르는 쪽이 붙인다 */
  parent: ArchyDoc;
  /** 새 상세 문서 */
  child: ArchyDoc;
  /** 옮긴 요소 id(고른 요소 포함) */
  moved: string[];
  /** 고른 요소로 다시 이은 선·관계 */
  rewired: { edges: number; links: number };
  /** 이을 수 없어 끊은 선·관계(같은 레이어가 아니거나 규칙에 맞지 않음) */
  cut: { edges: Edge[]; links: Link[] };
}

/** 고른 요소 + 자손(그룹) + 그 위에 올라앉은 것(STACK_KINDS, 위로 끝까지, 그들의 자손도) */
export function extractSet(doc: ArchyDoc, id: string): Set<string> {
  const set = new Set<string>([id]);
  const kids = new Map<string, string[]>();
  for (const n of doc.nodes) if (n.parent) kids.set(n.parent, [...(kids.get(n.parent) ?? []), n.id]);
  let grew = true;
  while (grew) {
    grew = false;
    const add = (x: string) => {
      if (!set.has(x)) {
        set.add(x);
        grew = true;
      }
    };
    for (const x of [...set]) for (const k of kids.get(x) ?? []) add(k);
    // 위 요소(from)가 아래 요소(to)에 의존 — 옮기는 것 위에 올라앉은 것도 함께
    for (const l of doc.links) if (set.has(l.to) && STACK_KINDS.includes(l.kind)) add(l.from);
  }
  return set;
}

export function extractDetail(doc: ArchyDoc, id: string): ExtractResult | null {
  const g = doc.nodes.find((n) => n.id === id);
  if (!g) return null;
  const set = extractSet(doc, id);
  const gone = new Set([...set].filter((x) => x !== id)); // 원래 문서에서 빠지는 것
  const byId = new Map(doc.nodes.map((n) => [n.id, n]));
  const cut: ExtractResult["cut"] = { edges: [], links: [] };

  // 원래 문서 — 경계를 넘는 선은 빠지는 쪽 끝을 고른 요소로(같은 레이어일 때만), 같은 선은 하나로
  const edges: Edge[] = [];
  const seen = new Set<string>();
  let reEdges = 0;
  for (const e of doc.edges) {
    const a = gone.has(e.from), b = gone.has(e.to);
    if (!a && !b) {
      edges.push(e);
      seen.add(`${e.from}>${e.to}>${e.kind}`);
      continue;
    }
    if (a && b) continue; // 상세 파일 안으로
    const from = a ? id : e.from, to = b ? id : e.to;
    const other = byId.get(a ? e.to : e.from)!;
    if (other.layer !== g.layer || from === to) {
      cut.edges.push(e);
      continue;
    }
    const k = `${from}>${to}>${e.kind}`;
    if (!seen.has(k)) {
      seen.add(k);
      edges.push({ ...e, from, to });
    }
    reEdges++;
  }
  const links: Link[] = [];
  const seenL = new Set(doc.links.filter((l) => !gone.has(l.from) && !gone.has(l.to)).map((l) => `${l.from}>${l.to}`));
  let reLinks = 0;
  const li = new Map(doc.layers.map((L, i) => [L.id, i]));
  const at = (x: string) => li.get(byId.get(x)!.layer)!;
  for (const l of doc.links) {
    const a = gone.has(l.from), b = gone.has(l.to);
    if (!a && !b) {
      links.push(l);
      continue;
    }
    if (a && b) continue;
    // 옮긴 쪽 끝을 고른 요소로 — 위·아래 방향이 그대로일 때만(밖의 서비스가 옮긴 VM 에 의존 → 랙에 의존:
    // 랙이 멈추면 상세 파일 전체가 멈춘다는 규칙과 맞는다). 방향이 뒤집히거나 같은 레이어가 되면 끊는다
    const from = a ? id : l.from, to = b ? id : l.to;
    if (Math.sign(at(from) - at(to)) !== Math.sign(at(l.from) - at(l.to)) || at(from) === at(to)) {
      cut.links.push(l);
      continue;
    }
    const k = `${from}>${to}`;
    if (!seenL.has(k)) {
      seenL.add(k);
      links.push({ ...l, from, to });
    }
    reLinks++;
  }
  // 시나리오 — 옮긴 요소는 고른 요소로 보고, 같은 곳을 도는 단계는 하나로
  const scenarios: Scenario[] = doc.scenarios.map((s) => {
    const steps = [];
    for (const st of s.steps) {
      const from = gone.has(st.from) ? id : st.from, to = gone.has(st.to) ? id : st.to;
      if (from === to) continue;
      // 동시 갈래도 같은 규칙 — 옮긴 요소는 고른 요소로, 제자리를 도는 갈래·주 갈래와 겹치는 갈래는 뺀다
      const also = (st.also ?? [])
        .map((b) => ({ from: gone.has(b.from) ? id : b.from, to: gone.has(b.to) ? id : b.to }))
        .filter((b, i, all) => b.from !== b.to && !(b.from === from && b.to === to) && all.findIndex((x) => x.from === b.from && x.to === b.to) === i);
      const { also: _a, ...main } = st;
      steps.push(also.length ? { ...main, from, to, also } : { ...main, from, to });
    }
    return { ...s, steps };
  });
  const parent: ArchyDoc = { ...doc, nodes: doc.nodes.filter((n) => !gone.has(n.id)), edges, links, scenarios };

  // 상세 문서 — 같은 레이어(좌표가 같게), 옮긴 요소, 양 끝이 다 옮겨진 선·관계, 단계
  const keep = (n: ArchyNode): ArchyNode => {
    const { ref: _ref, ...rest } = n;
    // 밖에 남은 그룹에 들어 있던 요소는 소속을 뗀다
    if (rest.parent && !set.has(rest.parent)) {
      const { parent: _p, ...free } = rest;
      return free;
    }
    return rest;
  };
  const childNodes = doc.nodes.filter((n) => set.has(n.id)).map(keep);
  const used = new Set(childNodes.map((n) => n.custom).filter(Boolean));
  const child: ArchyDoc = {
    schema: doc.schema,
    title: g.name,
    layers: doc.layers.map((l) => ({ ...l })),
    nodes: childNodes,
    edges: doc.edges.filter((e) => set.has(e.from) && set.has(e.to)),
    links: doc.links.filter((l) => set.has(l.from) && set.has(l.to)),
    scenarios: doc.scenarios
      .map((s) => ({
        ...s,
        steps: s.steps
          .filter((st) => set.has(st.from) && set.has(st.to))
          .map((st) => {
            const also = st.also?.filter((b) => set.has(b.from) && set.has(b.to));
            const { also: _a, ...main } = st;
            return also?.length ? { ...main, also } : main;
          }),
      }))
      .filter((s) => s.steps.length),
  };
  const types = (doc.types ?? []).filter((t) => used.has(t.id));
  if (types.length) child.types = types;
  return { parent, child, moved: [...set], rewired: { edges: reEdges, links: reLinks }, cut };
}

/** 떼어 낼 만한가 — 옮길 것이 고른 요소 하나뿐이면 의미가 없다(그룹이 아니고 위에 쌓인 것도 없음) */
export const canExtract = (doc: ArchyDoc, id: string) => {
  const n = doc.nodes.find((x) => x.id === id);
  return !!n && (isGroup(n) || extractSet(doc, id).size > 1);
};
