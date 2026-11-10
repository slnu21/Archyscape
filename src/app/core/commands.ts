// 문서 편집 명령 — 전부 순수 함수(doc → 새 doc). 스토어가 결과를 히스토리에 쌓는다.
// 규칙을 어기는 요청(다른 레이어끼리 연결 등)은 문서를 그대로 돌려준다(호출부가 같은 참조로 무변경을 안다).

import { typeLabel, tr } from "../i18n";
import { DEFAULT_EDGE_KIND, NODE_H, NODE_W, typeInfo } from "./catalog";
import { box, containerAt, descendants, isGroup, snap } from "./geometry";
import { layerById, newId, nodeById } from "./query";
import type { ArchyDoc, ArchyNode, Branch, EdgeKind, Layer, LayerKind, LinkKind, Step } from "./types";

export function addNode(doc: ArchyDoc, type: string, layer: string, at: { x: number; y: number }): { doc: ArchyDoc; id: string } {
  const info = typeInfo(type);
  const id = newId(doc, type);
  const count = doc.nodes.filter((n) => n.type === type).length + 1;
  const n: ArchyNode = info.group
    ? { id, layer, type, name: `${typeLabel(type)} ${count}`, x: snap(at.x - 140), y: snap(at.y - 90), w: 280, h: 180 }
    : { id, layer, type, name: `${typeLabel(type)} ${count}`, x: snap(at.x), y: snap(at.y) };
  if (!info.group) {
    const par = containerAt(doc, layer, at.x, at.y);
    if (par) n.parent = par.id;
  }
  return { doc: { ...doc, nodes: [...doc.nodes, n] }, id };
}

export function updateNode(doc: ArchyDoc, id: string, patch: Partial<Pick<ArchyNode, "name" | "sub" | "w" | "h">>): ArchyDoc {
  if (!nodeById(doc, id)) return doc;
  return { ...doc, nodes: doc.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)) };
}

/** 다른 저장 파일 연결 — undefined 면 뺀다(필드째) */
export function setNodeRef(doc: ArchyDoc, id: string, ref: string | undefined): ArchyDoc {
  const n = nodeById(doc, id);
  if (!n || n.ref === ref) return doc;
  const { ref: _old, ...rest } = n;
  return { ...doc, nodes: doc.nodes.map((m) => (m.id === id ? (ref ? { ...rest, ref } : rest) : m)) };
}

/** 노드(그룹이면 자손까지)를 옮긴 위치로 놓는다. 일반 노드는 놓인 곳의 그룹으로 소속을 다시 정한다. */
export function placeNodes(doc: ArchyDoc, positions: Record<string, { x: number; y: number }>, primary?: string): ArchyDoc {
  let nodes = doc.nodes.map((n) => (positions[n.id] ? { ...n, x: positions[n.id].x, y: positions[n.id].y } : n));
  const moved = { ...doc, nodes };
  if (primary) {
    const p = nodeById(moved, primary);
    if (p && !isGroup(p)) {
      const par = containerAt(moved, p.layer, p.x, p.y, new Set([p.id]));
      nodes = nodes.map((n) => {
        if (n.id !== p.id) return n;
        // 다른 그룹으로 옮기면 랙 U 위치는 의미가 없어진다
        const { parent: _old, u: _u, ...rest } = n;
        const keep = par?.id === n.parent && n.u ? { u: n.u } : {};
        return par ? { ...rest, ...keep, parent: par.id } : rest;
      });
    }
  }
  return { ...doc, nodes };
}

/** primary 와 그 자손을 (dx,dy) 만큼 — 드래그 미리보기·확정 공용 */
export function moveBy(doc: ArchyDoc, primary: string, dx: number, dy: number): ArchyDoc {
  const ids = [primary, ...descendants(doc, primary)];
  const pos: Record<string, { x: number; y: number }> = {};
  for (const id of ids) {
    const n = nodeById(doc, id);
    if (n) pos[id] = { x: n.x + dx, y: n.y + dy };
  }
  return placeNodes(doc, pos, primary);
}

/** 크기 바꾸기 — 그룹은 왼쪽 위 고정(80×60 이상), 일반 카드도 왼쪽 위를 고정하고 중심을 옮긴다(기본 크기 이상, 기본이면 w·h 를 뺀다) */
export function resizeNode(doc: ArchyDoc, id: string, w: number, h: number): ArchyDoc {
  const n = nodeById(doc, id);
  if (!n) return doc;
  if (isGroup(n)) return updateNode(doc, id, { w: Math.max(80, snap(w)), h: Math.max(60, snap(h)) });
  const b = box(n);
  const nw = Math.max(NODE_W, snap(w)), nh = Math.max(NODE_H, snap(h));
  const { w: _w, h: _h, ...rest } = n;
  const sized: ArchyNode = { ...rest, x: b.x0 + nw / 2, y: b.y0 + nh / 2, ...(nw !== NODE_W || nh !== NODE_H ? { w: nw, h: nh } : {}) };
  return { ...doc, nodes: doc.nodes.map((m) => (m.id === id ? sized : m)) };
}

export function deleteNode(doc: ArchyDoc, id: string): ArchyDoc {
  if (!nodeById(doc, id)) return doc;
  return {
    ...doc,
    nodes: doc.nodes
      .filter((n) => n.id !== id)
      .map((n) => {
        if (n.parent !== id) return n;
        const { parent: _p, ...rest } = n;
        return rest;
      }),
    edges: doc.edges.filter((e) => e.from !== id && e.to !== id),
    links: doc.links.filter((l) => l.from !== id && l.to !== id),
    scenarios: doc.scenarios.map((s) => ({ ...s, steps: dropNodeFromSteps(s.steps, id) })),
  };
}

/** 지운 요소를 지나는 단계는 빼고, 동시 갈래만 그 요소를 지나면 그 갈래만 뺀다 */
function dropNodeFromSteps(steps: Step[], id: string): Step[] {
  return steps
    .filter((st) => st.from !== id && st.to !== id)
    .map((st) => {
      if (!st.also?.some((b) => b.from === id || b.to === id)) return st;
      const also = st.also.filter((b) => b.from !== id && b.to !== id);
      if (also.length) return { ...st, also };
      const { also: _a, ...rest } = st;
      return rest;
    });
}

export function addEdge(doc: ArchyDoc, from: string, to: string, kind?: EdgeKind): { doc: ArchyDoc; id: string | null } {
  const a = nodeById(doc, from), b = nodeById(doc, to);
  if (!a || !b || a.id === b.id || a.layer !== b.layer) return { doc, id: null };
  if (doc.edges.some((e) => (e.from === from && e.to === to) || (e.from === to && e.to === from))) return { doc, id: null };
  const lk = layerById(doc, a.layer)?.kind ?? "custom";
  const id = newId(doc, "e");
  return { doc: { ...doc, edges: [...doc.edges, { id, from, to, kind: kind ?? DEFAULT_EDGE_KIND[lk] }] }, id };
}

export function updateEdge(doc: ArchyDoc, id: string, patch: { kind?: EdgeKind; label?: string }): ArchyDoc {
  return { ...doc, edges: doc.edges.map((e) => (e.id === id ? { ...e, ...patch } : e)) };
}

export const deleteEdge = (doc: ArchyDoc, id: string): ArchyDoc => ({ ...doc, edges: doc.edges.filter((e) => e.id !== id) });

/** 레이어 간 관계. 같은 레이어거나 이미 같은 관계가 있으면 무변경. */
export function addLink(doc: ArchyDoc, from: string, to: string, kind: LinkKind): { doc: ArchyDoc; id: string | null } {
  const a = nodeById(doc, from), b = nodeById(doc, to);
  if (!a || !b || a.layer === b.layer) return { doc, id: null };
  if (doc.links.some((l) => l.from === from && l.to === to && l.kind === kind)) return { doc, id: null };
  const id = newId(doc, "l");
  return { doc: { ...doc, links: [...doc.links, { id, from, to, kind }] }, id };
}

export const deleteLink = (doc: ArchyDoc, id: string): ArchyDoc => ({ ...doc, links: doc.links.filter((l) => l.id !== id) });

/** 레이어를 맨 위(또는 index 위치)에 추가 */
export function addLayer(doc: ArchyDoc, name = tr().doc.newLayer, kind: LayerKind = "custom", index = doc.layers.length): { doc: ArchyDoc; id: string } {
  const id = newId(doc, "L");
  const layers = [...doc.layers];
  layers.splice(index, 0, { id, name, kind });
  return { doc: { ...doc, layers }, id };
}

export function updateLayer(doc: ArchyDoc, id: string, patch: Partial<Pick<Layer, "name" | "kind">>): ArchyDoc {
  return { ...doc, layers: doc.layers.map((l) => (l.id === id ? { ...l, ...patch } : l)) };
}

/** 레이어를 한 칸 위(+1)/아래(-1)로 */
export function moveLayer(doc: ArchyDoc, id: string, dir: 1 | -1): ArchyDoc {
  const i = doc.layers.findIndex((l) => l.id === id), j = i + dir;
  if (i < 0 || j < 0 || j >= doc.layers.length) return doc;
  const layers = [...doc.layers];
  [layers[i], layers[j]] = [layers[j], layers[i]];
  return { ...doc, layers };
}

/** 레이어와 그 안의 요소를 지운다. 마지막 레이어는 지우지 않는다. */
export function deleteLayer(doc: ArchyDoc, id: string): ArchyDoc {
  if (doc.layers.length <= 1 || !layerById(doc, id)) return doc;
  let next: ArchyDoc = { ...doc, layers: doc.layers.filter((l) => l.id !== id) };
  for (const n of doc.nodes.filter((n) => n.layer === id)) next = deleteNode(next, n.id);
  return next;
}

export const setTitle = (doc: ArchyDoc, title: string): ArchyDoc => ({ ...doc, title });

export function addScenario(doc: ArchyDoc, name = tr().doc.newScenario): { doc: ArchyDoc; id: string } {
  const id = newId(doc, "s");
  return { doc: { ...doc, scenarios: [...doc.scenarios, { id, name, steps: [] }] }, id };
}

export function updateScenario(doc: ArchyDoc, id: string, patch: { name?: string }): ArchyDoc {
  return { ...doc, scenarios: doc.scenarios.map((s) => (s.id === id ? { ...s, ...patch } : s)) };
}

export const deleteScenario = (doc: ArchyDoc, id: string): ArchyDoc => ({ ...doc, scenarios: doc.scenarios.filter((s) => s.id !== id) });

export function addStep(doc: ArchyDoc, scenarioId: string, step: Step, index?: number): ArchyDoc {
  if (!nodeById(doc, step.from) || !nodeById(doc, step.to) || step.from === step.to) return doc;
  return {
    ...doc,
    scenarios: doc.scenarios.map((s) => {
      if (s.id !== scenarioId) return s;
      const steps = [...s.steps];
      steps.splice(index ?? steps.length, 0, step);
      return { ...s, steps };
    }),
  };
}

export function updateStep(doc: ArchyDoc, scenarioId: string, index: number, patch: Partial<Step>): ArchyDoc {
  return {
    ...doc,
    scenarios: doc.scenarios.map((s) =>
      s.id !== scenarioId ? s : { ...s, steps: s.steps.map((st, i) => (i === index ? { ...st, ...patch } : st)) },
    ),
  };
}

export function removeStep(doc: ArchyDoc, scenarioId: string, index: number): ArchyDoc {
  return {
    ...doc,
    scenarios: doc.scenarios.map((s) => (s.id !== scenarioId ? s : { ...s, steps: s.steps.filter((_, i) => i !== index) })),
  };
}

/** 단계에 동시 갈래 더하기 — 없는 요소·같은 요소·이미 있는 갈래(주 갈래 포함)면 무변경 */
export function addBranch(doc: ArchyDoc, scenarioId: string, index: number, b: Branch): ArchyDoc {
  if (!nodeById(doc, b.from) || !nodeById(doc, b.to) || b.from === b.to) return doc;
  const s = doc.scenarios.find((x) => x.id === scenarioId);
  const st = s?.steps[index];
  if (!st) return doc;
  const all = [{ from: st.from, to: st.to }, ...(st.also ?? [])];
  if (all.some((x) => x.from === b.from && x.to === b.to)) return doc;
  return updateStep(doc, scenarioId, index, { also: [...(st.also ?? []), { from: b.from, to: b.to }] });
}

/** 동시 갈래 빼기 — 마지막 갈래면 also 를 지운다(단방향으로) */
export function removeBranch(doc: ArchyDoc, scenarioId: string, index: number, branch: number): ArchyDoc {
  const st = doc.scenarios.find((x) => x.id === scenarioId)?.steps[index];
  if (!st?.also || branch < 0 || branch >= st.also.length) return doc;
  const also = st.also.filter((_, i) => i !== branch);
  return {
    ...doc,
    scenarios: doc.scenarios.map((s) =>
      s.id !== scenarioId
        ? s
        : {
            ...s,
            steps: s.steps.map((x, i) => {
              if (i !== index) return x;
              if (also.length) return { ...x, also };
              const { also: _a, ...rest } = x;
              return rest;
            }),
          },
    ),
  };
}

/** 단계를 from 자리에서 to 자리로 옮긴다(나머지는 밀린다). 범위 밖이거나 같으면 무변경. */
export function moveStep(doc: ArchyDoc, scenarioId: string, from: number, to: number): ArchyDoc {
  const s = doc.scenarios.find((x) => x.id === scenarioId);
  if (!s || from === to || from < 0 || to < 0 || from >= s.steps.length || to >= s.steps.length) return doc;
  const steps = [...s.steps];
  const [moved] = steps.splice(from, 1);
  steps.splice(to, 0, moved);
  return { ...doc, scenarios: doc.scenarios.map((x) => (x.id === scenarioId ? { ...x, steps } : x)) };
}

/** 노드의 상자 중심 — UI 가 링크 대상 위치를 고를 때 */
export const centerOf = (n: ArchyNode) => {
  const b = box(n);
  return { x: b.cx, y: b.cy };
};
