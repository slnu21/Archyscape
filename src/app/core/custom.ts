// 사용자 정의 개체 — 문서(doc.types)에 저장되는 "내 개체" 종류와 그 편집 명령. 전부 순수 함수.
// 노드의 type 은 늘 기본 종류(base)라서 기하·앵커·영향 분석은 그대로 동작하고, custom 은 이름·아이콘만 바꾼다.

import { typeLabel } from "../i18n";
import { NODE_TYPES, typeInfo, type NodeTypeInfo } from "./catalog";
import { addNode } from "./commands";
import { newId } from "./query";
import type { ArchyDoc, ArchyNode, CustomType } from "./types";

/** 사용자 정의 아이콘 고르기에 쓰는 이름(기본 종류 아이콘 + 범용 몇 개) */
export const CUSTOM_ICONS = [
  "generic",
  "chip",
  "camera",
  "printer",
  "phone",
  "cloud",
  "key",
  ...[...new Set(Object.values(NODE_TYPES).map((t) => t.icon))],
];

export const MAX_GLYPH = 2;

export const customTypes = (doc: ArchyDoc): CustomType[] => doc.types ?? [];

export const customTypeById = (doc: ArchyDoc, id: string | undefined): CustomType | undefined =>
  id ? customTypes(doc).find((t) => t.id === id) : undefined;

export interface NodeLook extends NodeTypeInfo {
  glyph?: string;
}

/** 노드가 화면·내보내기에 보이는 종류 — 정의가 지워졌으면 기본 종류로(fail-soft) */
export function nodeInfo(doc: ArchyDoc, n: Pick<ArchyNode, "type" | "custom">): NodeLook {
  const base = { ...typeInfo(n.type), label: typeLabel(n.type) };
  const c = customTypeById(doc, n.custom);
  if (!c) return base;
  return { ...base, label: c.label, icon: c.icon ?? base.icon, glyph: c.glyph || undefined };
}

const cleanGlyph = (g: string | undefined) => {
  const s = [...(g ?? "").trim()].slice(0, MAX_GLYPH).join("");
  return s || undefined;
};

/** 새 종류. 이름이 비면 무변경. base 를 모르면 메모(일반 카드)로. */
export function addCustomType(doc: ArchyDoc, def: Omit<CustomType, "id">): { doc: ArchyDoc; id: string | null } {
  const label = def.label.trim();
  if (!label) return { doc, id: null };
  const id = newId(doc, "t");
  const t: CustomType = { id, label, base: NODE_TYPES[def.base] ? def.base : "note" };
  if (def.icon) t.icon = def.icon;
  const glyph = cleanGlyph(def.glyph);
  if (glyph) t.glyph = glyph;
  return { doc: { ...doc, types: [...customTypes(doc), t] }, id };
}

/**
 * 종류 고치기. base 를 바꾸면 그 종류로 만든 노드의 type 도 따라 바뀐다.
 * 단 그룹 ↔ 일반이 갈리는 변경은 좌표 의미가 달라서(좌상단 ↔ 중심) 쓰는 노드가 있으면 거절한다.
 */
export function updateCustomType(doc: ArchyDoc, id: string, patch: Partial<Omit<CustomType, "id">>): ArchyDoc {
  const cur = customTypeById(doc, id);
  if (!cur) return doc;
  const next: CustomType = { ...cur };
  if (patch.label !== undefined) {
    const l = patch.label.trim();
    if (!l) return doc;
    next.label = l;
  }
  if ("icon" in patch) {
    if (patch.icon) next.icon = patch.icon;
    else delete next.icon;
  }
  if ("glyph" in patch) {
    const g = cleanGlyph(patch.glyph);
    if (g) next.glyph = g;
    else delete next.glyph;
  }
  let nodes = doc.nodes;
  if (patch.base !== undefined && patch.base !== cur.base && NODE_TYPES[patch.base]) {
    const users = doc.nodes.filter((n) => n.custom === id);
    if (users.length && !!typeInfo(patch.base).group !== !!typeInfo(cur.base).group) return doc;
    next.base = patch.base;
    nodes = doc.nodes.map((n) => (n.custom === id ? { ...n, type: patch.base! } : n));
  }
  return { ...doc, nodes, types: customTypes(doc).map((t) => (t.id === id ? next : t)) };
}

/** 종류를 지운다 — 그 종류로 만든 노드는 남기고 기본 종류로 돌아간다 */
export function deleteCustomType(doc: ArchyDoc, id: string): ArchyDoc {
  if (!customTypeById(doc, id)) return doc;
  return {
    ...doc,
    types: customTypes(doc).filter((t) => t.id !== id),
    nodes: doc.nodes.map((n) => {
      if (n.custom !== id) return n;
      const { custom: _c, ...rest } = n;
      return rest;
    }),
  };
}

/** 사용자 정의 종류의 노드를 놓는다 — 이름은 "<종류 이름> N" */
export function addCustomNode(doc: ArchyDoc, typeId: string, layer: string, at: { x: number; y: number }): { doc: ArchyDoc; id: string | null } {
  const c = customTypeById(doc, typeId);
  if (!c) return { doc, id: null };
  const r = addNode(doc, c.base, layer, at);
  const count = doc.nodes.filter((n) => n.custom === c.id).length + 1;
  return {
    doc: { ...r.doc, nodes: r.doc.nodes.map((n) => (n.id === r.id ? { ...n, custom: c.id, name: `${c.label} ${count}` } : n)) },
    id: r.id,
  };
}

/**
 * 놓인 요소의 종류를 사용자 개체로 바꾸거나(typeId) 기본 종류로 되돌린다(null).
 * 그룹 ↔ 일반이 갈리면 좌표 의미가 달라서 거절한다.
 */
export function setNodeCustom(doc: ArchyDoc, nodeId: string, typeId: string | null): ArchyDoc {
  const n = doc.nodes.find((m) => m.id === nodeId);
  if (!n) return doc;
  if (typeId === null) {
    if (!n.custom) return doc;
    const { custom: _c, ...rest } = n;
    return { ...doc, nodes: doc.nodes.map((m) => (m.id === nodeId ? rest : m)) };
  }
  const c = customTypeById(doc, typeId);
  if (!c || n.custom === typeId || !!typeInfo(c.base).group !== !!typeInfo(n.type).group) return doc;
  return { ...doc, nodes: doc.nodes.map((m) => (m.id === nodeId ? { ...m, type: c.base, custom: c.id } : m)) };
}

/** 쓰고 있는 노드 수 — 지우기 확인·안내용 */
export const customUsage = (doc: ArchyDoc, id: string) => doc.nodes.filter((n) => n.custom === id).length;
