// 상세 파일 — 새로 만들기·떼어 내기·끊긴 연결 찾기. 6차 2 `link-flow`.
// 새 파일은 이 문서 폴더에 요소 이름으로 제안하고(대화상자), 연결은 그 폴더 기준 상대 경로로 적는다.

import { useEffect, useState } from "react";
import { create } from "zustand";
import { type Bundle, collectLinked } from "../core/bundle";
import * as C from "../core/commands";
import { canExtract, extractDetail, type ExtractResult } from "../core/extract";
import { DOC_EXT, safeFileStem } from "../core/filename";
import { nodeById } from "../core/query";
import { refName, relRef, resolveRef, samePath } from "../core/ref";
import type { ArchyDoc } from "../core/types";
import { linkKindLabel, tr } from "../i18n";
import { askYes, fileMtime, inTauri, pickSaveDocPath, readDocument, writeDocument } from "../platform/docio";
import { useEditor } from "../store/editor";
import { openInTab, useTabs } from "./tabs";
import { showToast } from "./Toast";

/** 상세 파일 저장 위치 — 이 문서 폴더에 요소 이름으로 제안. path 를 주면 묻지 않는다(시험) */
async function targetFor(id: string, path?: string): Promise<string | null> {
  const st = useEditor.getState();
  const n = nodeById(st.doc, id);
  if (!n) return null;
  if (!st.filePath) return (showToast(tr().ref.needSaved, true), null);
  if (!path && !inTauri()) return (showToast(tr().ref.desktopOnly, true), null);
  const target = path ?? (await pickSaveDocPath(resolveRef(st.filePath, `${safeFileStem(n.name)}.${DOC_EXT}`)));
  if (!target) return null;
  if (samePath(target, st.filePath)) return (showToast(tr().ref.self, true), null);
  return target;
}

async function write(doc: ArchyDoc, path: string): Promise<boolean> {
  try {
    await writeDocument(doc, path);
    return true;
  } catch (e) {
    showToast(tr().file.error(e instanceof Error ? e.message : String(e)), true);
    return false;
  }
}

/** 새 상세 파일 — 같은 레이어 구성에 이 요소 하나(받침)를 넣어 저장하고, 연결하고, 탭으로 연다 */
export async function createDetail(id: string, path?: string) {
  const target = await targetFor(id, path);
  if (!target) return;
  const st = useEditor.getState();
  const n = nodeById(st.doc, id)!;
  const { ref: _r, parent: _p, ...base } = n;
  const doc: ArchyDoc = { schema: st.doc.schema, title: n.name, layers: st.doc.layers.map((l) => ({ ...l })), nodes: [base], edges: [], links: [], scenarios: [] };
  if (n.custom && st.doc.types) doc.types = st.doc.types.filter((t) => t.id === n.custom);
  if (!(await write(doc, target))) return;
  const from = st.filePath!;
  useEditor.getState().apply((d) => C.setNodeRef(d, id, relRef(from, target)));
  openInTab(doc, target, useTabs.getState().active);
  showToast(tr().ref.created(refName(target)));
}

/** 이 요소와 그 안·그 위에 쌓인 것을 상세 파일로 옮긴다 — 경계를 넘는 선은 남은 상자로 다시 잇는다. 되돌리기는 이 문서만 */
export async function extractToDetail(id: string, path?: string, confirmed = false) {
  const st = useEditor.getState();
  if (!canExtract(st.doc, id)) return showToast(tr().ref.cantExtract, true);
  const r = extractDetail(st.history.present, id)!;
  const t = tr().ref;
  const summary = t.extractSummary(r.moved.length - 1, r.rewired.edges + r.rewired.links, r.cut.edges.length + r.cut.links.length);
  // 끊는 선은 무엇인지 보여 준다 — 확인 창엔 8개까지, 알림엔 2개까지
  const cut = cutLines(st.history.present, r);
  const list = (n: number) => cut.slice(0, n).join(", ") + (cut.length > n ? t.extractMore(cut.length - n) : "");
  const detail = cut.length ? `\n\n${t.extractCutHead}\n${cut.slice(0, 8).map((l) => `· ${l}`).join("\n")}${cut.length > 8 ? `\n${t.extractMore(cut.length - 8)}` : ""}` : "";
  if (!confirmed && !(await askYes(`${t.extractAsk(nodeById(st.doc, id)!.name)}\n\n${summary}${detail}`, t.extractOk))) return;
  const target = await targetFor(id, path);
  if (!target) return;
  if (!(await write(r.child, target))) return;
  const from = useEditor.getState().filePath!;
  useEditor.getState().apply(() => C.setNodeRef(r.parent, id, relRef(from, target)));
  useEditor.getState().set({ sel: { type: "node", id }, impact: null });
  showToast(`${t.extracted(refName(target))} · ${summary}${cut.length ? ` (${list(2)})` : ""} · ${t.extractUndo}`);
}

/** 끊는 선·관계를 사람이 읽게 — "vSwitch0 → VM web-01" */
export function cutLines(doc: ArchyDoc, r: ExtractResult): string[] {
  const nm = (x: string) => nodeById(doc, x)?.name ?? x;
  return [...r.cut.edges.map((e) => `${nm(e.from)} → ${nm(e.to)}`), ...r.cut.links.map((l) => `${nm(l.from)} → ${nm(l.to)} (${linkKindLabel(l.kind)})`)];
}

/** 찾을 수 없는 상세 파일(요소 id) — 파일을 열 때·창으로 돌아올 때 확인한다 */
export const useRefCheck = create<{ missing: Set<string> }>(() => ({ missing: new Set() }));

/** 이 문서의 상세 파일 목록이 바뀌었는지 보는 열쇠 */
export const refsKey = (doc: ArchyDoc, filePath: string | null) => `${filePath}|${doc.nodes.filter((n) => n.ref).map((n) => `${n.id}=${n.ref}`).join(",")}`;

export async function checkRefs() {
  const { doc, filePath } = useEditor.getState();
  const key = refsKey(doc, filePath);
  const missing = new Set<string>();
  // 브라우저에서는 파일을 볼 수 없다 — 모두 있다고 본다
  if (inTauri() && filePath) {
    await Promise.all(
      doc.nodes.filter((n) => n.ref).map(async (n) => {
        if ((await fileMtime(resolveRef(filePath, n.ref!))) === null) missing.add(n.id);
      }),
    );
  }
  // 그사이 다른 탭·문서로 바뀌었으면 버린다
  if (refsKey(useEditor.getState().doc, useEditor.getState().filePath) === key) useRefCheck.setState({ missing });
}

/** 지금 파일에서 ↗ 로 이어진 상세 파일 묶음(저장된 내용) — 찾기·영향 분석이 쓴다. 연결이 바뀌면 다시 읽는다. ADR 0004 */
export function useLinkedBundle(enabled: boolean): Bundle | null {
  const key = useEditor((s) => refsKey(s.doc, s.filePath));
  const [got, setGot] = useState<{ key: string; b: Bundle } | null>(null);
  useEffect(() => {
    const { doc, filePath } = useEditor.getState();
    if (!enabled || !filePath || !doc.nodes.some((n) => n.ref)) return;
    let alive = true;
    void collectLinked(doc, filePath, readDocument).then((b) => alive && setGot({ key, b }));
    return () => {
      alive = false;
    };
  }, [enabled, key]);
  return enabled && got?.key === key ? got.b : null;
}
