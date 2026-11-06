// 자유 속성 — 요소마다 키-값 목록(IP·OS·담당자 …). 전부 순수 함수.
// 표시: 고정(pin)한 것은 카드 아래에 늘, 나머지는 마우스를 올리면 툴팁으로("항상" 모드면 전부 카드 아래에).

import { nodeById } from "./query";
import type { ArchyDoc, ArchyNode, Attr } from "./types";

export type AttrMode = "hover" | "always";
/** 카드 아래에 그리는 줄 수 상한 — 넘치면 "+N" */
export const MAX_ATTR_LINES = 4;

export const attrsOf = (n: Pick<ArchyNode, "attrs">): Attr[] => n.attrs ?? [];
const filled = (a: Attr) => !!(a.key.trim() || a.value.trim());

function setAttrs(doc: ArchyDoc, id: string, f: (list: Attr[]) => Attr[]): ArchyDoc {
  const n = nodeById(doc, id);
  if (!n) return doc;
  const list = f(attrsOf(n));
  return {
    ...doc,
    nodes: doc.nodes.map((m) => {
      if (m.id !== id) return m;
      const { attrs: _a, ...rest } = m;
      return list.length ? { ...rest, attrs: list } : rest;
    }),
  };
}

export const addAttr = (doc: ArchyDoc, id: string, a: Attr = { key: "", value: "" }) => setAttrs(doc, id, (l) => [...l, a]);

export function updateAttr(doc: ArchyDoc, id: string, i: number, patch: Partial<Attr>): ArchyDoc {
  return setAttrs(doc, id, (l) =>
    l.map((a, j) => {
      if (j !== i) return a;
      const next = { ...a, ...patch };
      if (!next.pin) delete next.pin;
      return next;
    }),
  );
}

export const removeAttr = (doc: ArchyDoc, id: string, i: number) => setAttrs(doc, id, (l) => l.filter((_, j) => j !== i));

/** 한 칸 위(-1)·아래(+1)로 — 끝이면 그대로 */
export function moveAttr(doc: ArchyDoc, id: string, i: number, dir: -1 | 1): ArchyDoc {
  const l = attrsOf(nodeById(doc, id) ?? {});
  const j = i + dir;
  if (i < 0 || i >= l.length || j < 0 || j >= l.length) return doc;
  return setAttrs(doc, id, (list) => {
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    return next;
  });
}

/** 카드 아래에 늘 보일 속성 — 고정한 것(모드가 "always" 면 전부), 빈 줄은 빼고 */
export const shownAttrs = (n: Pick<ArchyNode, "attrs">, mode: AttrMode): Attr[] => attrsOf(n).filter((a) => filled(a) && (mode === "always" || a.pin));

/** 툴팁에 보일 속성 — 빈 줄만 빼고 전부 */
export const tipAttrs = (n: Pick<ArchyNode, "attrs">): Attr[] => attrsOf(n).filter(filled);

export const attrText = (a: Attr) => (a.key.trim() ? `${a.key.trim()}: ${a.value}` : a.value);

/** 파일에서 읽은 attrs 가 올바른가 */
export const validAttrs = (v: unknown): boolean =>
  Array.isArray(v) && v.every((a) => a && typeof a === "object" && typeof a.key === "string" && typeof a.value === "string" && (a.pin === undefined || typeof a.pin === "boolean"));