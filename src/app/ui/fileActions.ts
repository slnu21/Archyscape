// 파일 메뉴 동작 — 스토어와 플랫폼 브리지를 잇는다. 실패는 토스트로(앱은 계속).

import { baseName } from "../core/filename";
import { blankDoc, sampleDoc } from "../core/sample";
import type { ArchyDoc } from "../core/types";
import { confirmDiscard, DocError, exportData, type ExportExt, exportText, initialFile, openDocument, readDocument, saveDocument } from "../platform/docio";
import { isDirty, useEditor } from "../store/editor";
import { fitToStage } from "./Canvas";
import { clearRecovery, forgetRecent, rememberRecent } from "./session";
import { rememberMtime } from "./watch";
import { showToast } from "./Toast";

function fail(e: unknown) {
  if (e instanceof DocError) showToast(`${e.message}${e.details.length ? ` — ${e.details.slice(0, 3).join(" · ")}` : ""}`, true);
  else showToast(`오류: ${e instanceof Error ? e.message : String(e)}`, true);
}

async function guard(): Promise<boolean> {
  return !isDirty(useEditor.getState()) || (await confirmDiscard());
}

function loadInto(doc: ArchyDoc, path: string | null) {
  useEditor.getState().load(doc, path);
  requestAnimationFrame(() => fitToStage(document.getElementById("cv")));
  void clearRecovery();
  void rememberRecent(path);
  void rememberMtime(path);
}

export async function newDocument(sample = false) {
  if (!(await guard())) return;
  loadInto(sample ? sampleDoc() : blankDoc(), null);
  showToast(sample ? "예제 문서를 열었어요" : "새 문서");
}

export async function openFile() {
  try {
    if (!(await guard())) return;
    const r = await openDocument();
    if (!r) return;
    loadInto(r.doc, r.path);
    showToast(`열었어요: ${r.path ? baseName(r.path) : r.doc.title}`);
  } catch (e) {
    fail(e);
  }
}

export async function saveFile(saveAs = false) {
  const st = useEditor.getState();
  try {
    st.commitPreview();
    const doc = useEditor.getState().history.present;
    const path = await saveDocument(doc, st.filePath, saveAs);
    if (!path) return false;
    useEditor.getState().markSaved(path, doc);
    showToast(`저장했어요: ${baseName(path)}`);
    void rememberRecent(path);
    await rememberMtime(path);
    if (!isDirty(useEditor.getState())) void clearRecovery();
    return true;
  } catch (e) {
    fail(e);
    return false;
  }
}

export async function exportFile(kind: "md" | "json", text: string) {
  try {
    const path = await exportText(text, useEditor.getState().doc.title, kind);
    if (path) showToast(`내보냈어요: ${baseName(path)}`);
  } catch (e) {
    fail(e);
  }
}

/** 이미지(SVG/PNG)·뷰어(HTML)·에이전트 매뉴얼(MD)·CLI(MJS)를 파일로 */
export async function exportImage(data: string | Uint8Array, name: string, ext: ExportExt) {
  try {
    const path = await exportData(data, name, ext);
    if (path) showToast(`내보냈어요: ${baseName(path)}`);
  } catch (e) {
    fail(e);
  }
}

/** 최근 파일 열기 — 없어졌거나 열 수 없으면 목록에서 뺀다 */
export async function openRecent(path: string) {
  try {
    if (!(await guard())) return;
    loadInto(await readDocument(path), path);
    showToast(`열었어요: ${baseName(path)}`);
  } catch (e) {
    fail(e);
    void forgetRecent(path);
  }
}

/** 시작할 때 — 파일 연결로 받은 문서가 있으면 연다 */
export async function openInitial() {
  try {
    const path = await initialFile();
    if (path) loadInto(await readDocument(path), path);
  } catch (e) {
    fail(e);
  }
}
