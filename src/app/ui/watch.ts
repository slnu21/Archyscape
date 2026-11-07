// 열어 둔 문서가 밖에서 바뀌었는지(에이전트가 파일을 고쳤는지) — 창에 돌아올 때와 2.5초마다 고친 시각을 본다.
// 바뀌었으면 위쪽에 "다시 불러오기"를 띄운다. 앱이 저장한 것은 그 시각을 기억해 두므로 알리지 않는다.

import { create } from "zustand";
import { baseName } from "../core/filename";
import { isExternalChange } from "../core/session";
import { fileMtime, readDocument } from "../platform/docio";
import { tr } from "../i18n";
import { useEditor } from "../store/editor";
import { fitToStage } from "./Canvas";
import { showToast } from "./Toast";

export const WATCH_MS = 2500;

export const useWatch = create<{ changed: { path: string; at: number } | null }>(() => ({ changed: null }));

let known: number | null = null;
let dismissed: number | null = null;

/** 탭을 바꿀 때 — 탭마다 기준 시각을 따로 둔다 */
export interface WatchSnap {
  known: number | null;
  dismissed: number | null;
  changed: { path: string; at: number } | null;
}
export const watchSnap = (): WatchSnap => ({ known, dismissed, changed: useWatch.getState().changed });
export function watchRestore(s: WatchSnap | null) {
  known = s?.known ?? null;
  dismissed = s?.dismissed ?? null;
  useWatch.setState({ changed: s?.changed ?? null });
}

/** 열거나 저장한 직후 — 그 시각을 기준으로 삼는다 */
export async function rememberMtime(path: string | null) {
  known = path ? await fileMtime(path) : null;
  dismissed = null;
  useWatch.setState({ changed: null });
}

export async function checkExternal() {
  const path = useEditor.getState().filePath;
  if (!path) return;
  const m = await fileMtime(path);
  if (useEditor.getState().filePath !== path) return; // 그사이 다른 파일을 열었다
  if (isExternalChange(known, m, dismissed)) useWatch.setState({ changed: { path, at: m! } });
}

/** 다시 불러오기 — 보던 레이어·화면은 그대로 둔다 */
export async function reloadExternal() {
  const c = useWatch.getState().changed;
  if (!c) return;
  try {
    const doc = await readDocument(c.path);
    const st = useEditor.getState();
    const { layer, view, mode } = st;
    st.load(doc, c.path);
    useEditor.setState({ layer: doc.layers.some((l) => l.id === layer) ? layer : useEditor.getState().layer, view, mode });
    if (!doc.layers.some((l) => l.id === layer)) requestAnimationFrame(() => fitToStage(document.getElementById("cv")));
    known = c.at;
    dismissed = null;
    useWatch.setState({ changed: null });
    showToast(tr().file.reloaded(baseName(c.path)));
  } catch (e) {
    showToast(tr().file.reloadFailed(e instanceof Error ? e.message : String(e)), true);
  }
}

export function dismissExternal() {
  dismissed = useWatch.getState().changed?.at ?? null;
  useWatch.setState({ changed: null });
}