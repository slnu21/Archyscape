// 편집기 상태 — 문서(히스토리) + 화면 상태. 문서 변경은 반드시 apply(명령) 로만 → undo 가능.

import { create } from "zustand";
import { createHistory, push, redo, replace, undo, type History } from "../core/history";
import { layerById, nodeById } from "../core/query";
import { sampleDoc } from "../core/sample";
import type { ArchyDoc } from "../core/types";
import type { View } from "../core/viewport";

export type Mode = "edit" | "explode";
export type Tool = "select" | "connect";
export type Selection = { type: "node" | "edge" | "link"; id: string } | null;
export type { View };

export interface EditorState {
  history: History<ArchyDoc>;
  /** 화면에 그리는 문서 — 보통 history.present, 드래그 중엔 미리보기 */
  doc: ArchyDoc;
  /** 마지막으로 저장·연 문서(변경 표시용) */
  saved: ArchyDoc;
  filePath: string | null;

  layer: string;
  mode: Mode;
  tool: Tool;
  sel: Selection;
  /** sel(노드) 말고 함께 고른 노드 — Ctrl+클릭·끌어 고르기. sel 이 노드일 때만 의미가 있다. */
  multi: string[];
  /** 연결 도구에서 고른 출발 노드 */
  pending: string | null;
  ghost: boolean;
  /** 비춰 볼 참조 레이어 — null 이면 바로 아래 */
  refLayer: string | null;
  impact: string | null;
  /** 패널을 고정하지 않았을 때 레이어 설정을 열어 둔다(선택이 없어도) */
  layerPanel: boolean;
  view: View;

  scenario: string | null;
  step: number;
  playing: boolean;
  /** 재생 중 방금 도착한 노드 */
  pulse: string | null;
  /** 같은 단계를 다시 재생할 때도 애니메이션을 새로 시작시키는 표 */
  runToken: number;

  /** coalesce: 같은 키의 잇단 편집(글자 입력)을 되돌릴 지점 하나로 묶는다 */
  apply: (fn: (d: ArchyDoc) => ArchyDoc, coalesce?: string) => void;
  preview: (d: ArchyDoc) => void;
  commitPreview: () => void;
  cancelPreview: () => void;
  undo: () => void;
  redo: () => void;
  load: (d: ArchyDoc, filePath: string | null) => void;
  /** doc = 실제로 저장한 문서(저장 중에 더 고쳤을 수 있다) */
  markSaved: (filePath: string, doc: ArchyDoc) => void;

  set: (patch: Partial<EditorState>) => void;
  setLayer: (id: string) => void;
  select: (sel: Selection) => void;
  /** 노드 여러 개 고르기 — 첫째가 주 선택(속성 패널) */
  selectNodes: (ids: string[]) => void;
  /** Ctrl+클릭 — 고른 노드 묶음에 넣거나 뺀다 */
  toggleNode: (id: string) => void;
}

/** 문서가 바뀌어도 화면 상태가 없는 대상을 가리키지 않게 다듬는다 */
function reconcile(s: EditorState, doc: ArchyDoc): Partial<EditorState> {
  const patch: Partial<EditorState> = { doc };
  if (!layerById(doc, s.layer)) patch.layer = doc.layers[Math.min(doc.layers.length - 1, 0)].id;
  if (s.sel) {
    const alive =
      s.sel.type === "node" ? !!nodeById(doc, s.sel.id) : s.sel.type === "edge" ? doc.edges.some((e) => e.id === s.sel!.id) : doc.links.some((l) => l.id === s.sel!.id);
    if (!alive) patch.sel = null;
  }
  if (s.multi.length) {
    const multi = s.multi.filter((id) => !!nodeById(doc, id));
    if (patch.sel === null) {
      patch.sel = multi.length ? { type: "node", id: multi[0] } : null;
      patch.multi = multi.slice(1);
    } else if (multi.length !== s.multi.length) patch.multi = multi;
  }
  if (s.pending && !nodeById(doc, s.pending)) patch.pending = null;
  if (s.impact && !nodeById(doc, s.impact)) patch.impact = null;
  if (s.scenario && !doc.scenarios.some((x) => x.id === s.scenario)) {
    patch.scenario = doc.scenarios[0]?.id ?? null;
    patch.step = -1;
    patch.playing = false;
  }
  return patch;
}

const initial = sampleDoc();
let lastEdit: { key: string | null; at: number } = { key: null, at: 0 };

export const useEditor = create<EditorState>((set, get) => ({
  history: createHistory(initial),
  doc: initial,
  saved: initial,
  filePath: null,

  layer: "L1",
  mode: "edit",
  tool: "select",
  sel: null,
  multi: [],
  pending: null,
  ghost: true,
  refLayer: null,
  impact: null,
  layerPanel: false,
  view: { x: 0, y: 0, k: 1 },

  scenario: initial.scenarios[0]?.id ?? null,
  step: -1,
  playing: false,
  pulse: null,
  runToken: 0,

  apply: (fn, coalesce) => {
    const s = get();
    const next = fn(s.history.present);
    if (next === s.history.present) return;
    // 같은 키의 편집이 1.5초 안에 이어지면(글자 입력) 되돌릴 지점 하나로 묶는다
    const now = Date.now();
    const merge = !!coalesce && lastEdit.key === coalesce && now - lastEdit.at < 1500 && s.history.past.length > 0;
    lastEdit = { key: coalesce ?? null, at: now };
    set({ history: merge ? replace(s.history, next) : push(s.history, next), ...reconcile(s, next) });
  },
  preview: (d) => set({ doc: d }),
  commitPreview: () => {
    const s = get();
    if (s.doc === s.history.present) return;
    set({ history: push(s.history, s.doc) });
  },
  cancelPreview: () => set((s) => ({ doc: s.history.present })),
  undo: () => {
    const s = get();
    const h = undo(s.history);
    if (h !== s.history) set({ history: h, ...reconcile(s, h.present) });
  },
  redo: () => {
    const s = get();
    const h = redo(s.history);
    if (h !== s.history) set({ history: h, ...reconcile(s, h.present) });
  },
  load: (d, filePath) =>
    set({
      history: createHistory(d),
      doc: d,
      saved: d,
      filePath,
      layer: d.layers[Math.min(1, d.layers.length - 1)].id,
      sel: null,
      multi: [],
      pending: null,
      impact: null,
      scenario: d.scenarios[0]?.id ?? null,
      step: -1,
      playing: false,
      pulse: null,
    }),
  markSaved: (filePath, doc) => set({ saved: doc, filePath }),

  // 주 선택이나 레이어를 바꾸면 함께 고른 묶음은 풀린다(묶음은 한 레이어 안에서만)
  set: (patch) => set(("sel" in patch || "layer" in patch) && !("multi" in patch) ? { ...patch, multi: [] } : patch),
  setLayer: (id) => set({ layer: id, pending: null, multi: [] }),
  select: (sel) => set({ sel, multi: [] }),
  selectNodes: (ids) => set({ sel: ids.length ? { type: "node", id: ids[0] } : null, multi: ids.slice(1) }),
  toggleNode: (id) => {
    const cur = selectedNodes(get());
    get().selectNodes(cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]);
  },
}));

/** 지금 고른 노드 전부(주 선택이 먼저) */
export function selectedNodes(s: Pick<EditorState, "sel" | "multi">): string[] {
  return s.sel?.type === "node" ? [s.sel.id, ...s.multi.filter((id) => id !== s.sel!.id)] : [];
}

export const isDirty = (s: EditorState) => s.history.present !== s.saved;

/** 지금 비춰 볼 레이어 — 꺼져 있으면 null, 고른 게 없거나 사라졌으면 바로 아래 */
export function refLayerOf(s: Pick<EditorState, "doc" | "layer" | "ghost" | "refLayer">): string | null {
  if (!s.ghost) return null;
  if (s.refLayer && s.refLayer !== s.layer && layerById(s.doc, s.refLayer)) return s.refLayer;
  const i = s.doc.layers.findIndex((l) => l.id === s.layer);
  return i > 0 ? s.doc.layers[i - 1].id : null;
}
