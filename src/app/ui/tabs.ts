// 탭 — 편집기 스토어 = 지금 탭, 다른 탭은 그 상태의 스냅숏(바꿀 때 바꿔 끼운다). ADR 0003.
// 상세 파일(↗)은 새 탭으로 열고, 연 탭을 부모로 기억한다(경로 표시·Alt+←).

import { create } from "zustand";
import * as C from "../core/commands";
import { baseName } from "../core/filename";
import { nodeById } from "../core/query";
import { isAbsPath, refName, relRef, resolveRef, samePath } from "../core/ref";
import { closeTabInfo, crumbs, insertTab, nextTab, type TabInfo } from "../core/tabs";
import type { ArchyDoc } from "../core/types";
import { tr } from "../i18n";
import { confirmDiscard, inTauri, pickDocPath, readDocument } from "../platform/docio";
import { type EditorState, useEditor } from "../store/editor";
import { fitToStage } from "./Canvas";
import { resetPlayback } from "./playback";
import { rememberRecent } from "./session";
import { showToast } from "./Toast";
import { rememberMtime, watchRestore, watchSnap, type WatchSnap } from "./watch";

const KEYS = ["history", "doc", "saved", "filePath", "layer", "mode", "tool", "sel", "multi", "pending", "ghost", "refLayer", "impact", "layerPanel", "view", "scenario", "step"] as const;
type Snap = Pick<EditorState, (typeof KEYS)[number]> & { watch: WatchSnap };

interface TabsState {
  tabs: TabInfo[];
  active: string;
  /** 지금 탭이 아닌 탭들의 상태 */
  snaps: Record<string, Snap>;
}

export const useTabs = create<TabsState>(() => ({ tabs: [{ id: "t1", parent: null }], active: "t1", snaps: {} }));

let seq = 1;

function snapActive(): Snap {
  const s = useEditor.getState();
  const out = { watch: watchSnap() } as Snap;
  for (const k of KEYS) (out as unknown as Record<string, unknown>)[k] = s[k];
  return out;
}

function restore(snap: Snap) {
  const { watch, ...rest } = snap;
  useEditor.setState({ ...rest, playing: false, pulse: null });
  watchRestore(watch);
}

/** 탭 이름 — 파일 이름(확장자 뺌), 저장 전이면 문서 제목 */
export const tabTitle = (s: Pick<EditorState, "filePath" | "doc">) => (s.filePath ? refName(baseName(s.filePath)) : s.doc.title || tr().doc.newTitle);

/** 탭 id 의 상태 — 지금 탭이면 편집기에서 */
export function tabState(id: string): Pick<EditorState, "filePath" | "doc" | "history" | "saved"> | null {
  return id === useTabs.getState().active ? useEditor.getState() : (useTabs.getState().snaps[id] ?? null);
}

export const tabDirty = (id: string) => {
  const s = tabState(id);
  return !!s && s.history.present !== s.saved;
};

/** 저장 안 한 탭이 하나라도 있나(창 닫기) */
export const anyDirty = () => useTabs.getState().tabs.some((t) => tabDirty(t.id));

export function switchTab(id: string) {
  const t = useTabs.getState();
  if (id === t.active || !t.snaps[id]) return;
  resetPlayback();
  useEditor.getState().commitPreview();
  const snaps = { ...t.snaps, [t.active]: snapActive() };
  const next = snaps[id];
  delete snaps[id];
  restore(next);
  useTabs.setState({ snaps, active: id });
}

/** 이미 연 파일의 탭 */
const tabOfPath = (path: string) => useTabs.getState().tabs.find((t) => tabState(t.id)?.filePath && samePath(tabState(t.id)!.filePath!, path))?.id;

/** 이 파일이 다른 탭에 열려 있으면 그 탭으로 가고 true(파일 메뉴의 열기가 같은 파일을 두 번 열지 않게) */
export function focusTabOf(path: string | null): boolean {
  const had = path ? tabOfPath(path) : undefined;
  if (!had || had === useTabs.getState().active) return false;
  switchTab(had);
  return true;
}

/** 문서를 새 탭으로(같은 파일이 열려 있으면 그 탭으로). dirty: 아직 파일에 없는 내용(복구) */
export function openInTab(doc: ArchyDoc, path: string | null, parent: string | null, dirty = false) {
  const had = path ? tabOfPath(path) : undefined;
  if (had) return switchTab(had);
  resetPlayback();
  useEditor.getState().commitPreview();
  const t = useTabs.getState();
  const id = `t${++seq}`;
  useTabs.setState({ tabs: insertTab(t.tabs, { id, parent }), snaps: { ...t.snaps, [t.active]: snapActive() }, active: id });
  useEditor.getState().load(doc, path);
  // saved 를 다른 참조로 두면 isDirty
  useEditor.setState({ mode: "edit", tool: "select", layerPanel: false, ...(dirty ? { saved: { ...doc } } : {}) });
  requestAnimationFrame(() => fitToStage(document.getElementById("cv")));
  void rememberRecent(path);
  void rememberMtime(path);
}

/** 저장 안 한 탭의 문서 — 지금 탭이 먼저(복구본) */
export function dirtyTabDocs(): { doc: ArchyDoc; filePath: string | null }[] {
  const { tabs, active } = useTabs.getState();
  const ids = [active, ...tabs.map((t) => t.id).filter((id) => id !== active)];
  return ids.filter(tabDirty).map((id) => {
    const s = tabState(id)!;
    return { doc: s.history.present, filePath: s.filePath };
  });
}

/** 복구 — 첫 문서는 지금 탭에, 나머지는 새 탭에(모두 저장 안 됨). 지금 탭으로 돌아온다 */
export function restoreTabs(items: { doc: ArchyDoc; filePath: string | null }[]) {
  const [first, ...rest] = items;
  useEditor.getState().load(first.doc, first.filePath);
  useEditor.setState({ saved: { ...first.doc } });
  const home = useTabs.getState().active;
  for (const r of rest) openInTab(r.doc, r.filePath, null, true);
  switchTab(home);
  requestAnimationFrame(() => fitToStage(document.getElementById("cv")));
}

export async function closeTab(id: string) {
  const t = useTabs.getState();
  if (t.tabs.length <= 1 || !t.tabs.some((x) => x.id === id)) return;
  if (tabDirty(id) && !(await confirmDiscard())) return;
  const r = closeTabInfo(useTabs.getState().tabs, id, useTabs.getState().active);
  if (id === useTabs.getState().active) switchTab(r.active);
  const snaps = { ...useTabs.getState().snaps };
  delete snaps[id];
  useTabs.setState({ tabs: r.tabs, snaps });
}

export function cycleTab(d: 1 | -1) {
  const t = useTabs.getState();
  if (t.tabs.length > 1) switchTab(nextTab(t.tabs, t.active, d));
}

/** Alt+← — 이 탭을 연 탭으로 */
export function goParentTab() {
  const t = useTabs.getState();
  const c = crumbs(t.tabs, t.active);
  if (c.length > 1) switchTab(c[c.length - 2]);
}

/** 경로의 파일을 탭으로(이미 열려 있으면 그 탭) — 열면 true */
export async function openFileInTab(path: string): Promise<boolean> {
  const had = tabOfPath(path);
  if (had) return (switchTab(had), true);
  try {
    openInTab(await readDocument(path), path, useTabs.getState().active);
    return true;
  } catch (e) {
    showToast(tr().ref.missing(refName(path), e instanceof Error ? e.message : String(e)), true);
    return false;
  }
}

/** 요소의 상세 파일 열기(↗·우클릭) — 없으면 알리고 연결은 그대로 둔다 */
export async function openRef(id: string) {
  const st = useEditor.getState();
  const ref = nodeById(st.doc, id)?.ref;
  if (!ref) return;
  if (!st.filePath && !isAbsPath(ref)) return showToast(tr().ref.needSaved, true);
  const path = st.filePath ? resolveRef(st.filePath, ref) : ref;
  const had = tabOfPath(path);
  if (had) return switchTab(had);
  try {
    const doc = await readDocument(path);
    openInTab(doc, path, useTabs.getState().active);
    showToast(tr().ref.opened(refName(ref)));
  } catch (e) {
    showToast(tr().ref.missing(ref, e instanceof Error ? e.message : String(e)), true);
  }
}

/** 상세 파일 고르기(패널·우클릭) — 이 문서 폴더 기준 상대 경로로 적는다 */
export async function pickRef(id: string) {
  const from = useEditor.getState().filePath;
  if (!inTauri()) return showToast(tr().ref.desktopOnly, true);
  if (!from) return showToast(tr().ref.needSaved, true);
  const path = await pickDocPath();
  if (!path) return;
  if (samePath(path, from)) return showToast(tr().ref.self, true);
  useEditor.getState().apply((d) => C.setNodeRef(d, id, relRef(from, path)));
  showToast(tr().ref.linked(refName(path)));
}

export const unlinkRef = (id: string) => useEditor.getState().apply((d) => C.setNodeRef(d, id, undefined));
