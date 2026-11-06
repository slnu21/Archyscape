// 여러 요소 선택에 대한 UI 동작 — 단축키·패널 버튼 공용. 클립보드는 앱 안에서만(시스템 클립보드 아님).

import { nodesOfLayer } from "../core/query";
import * as S from "../core/selection";
import { moveWithRiders } from "../core/stack";
import { tr } from "../i18n";
import { selectedNodes, useEditor } from "../store/editor";
import { showToast } from "./Toast";

let clip: S.Clip | null = null;
/** 복사한 뒤 몇 번 붙였는지 — 같은 레이어면 붙일 때마다 조금씩 비켜 놓는다 */
let pasted = 0;
/** 잘라 낸 것은 같은 레이어에서도 첫 붙여넣기를 제자리에 */
let fromCut = false;
const OFFSET = 20;

export const hasClip = () => !!clip;

export function selectAll() {
  const st = useEditor.getState();
  if (st.mode !== "edit") return;
  st.selectNodes(nodesOfLayer(st.doc, st.layer).map((n) => n.id));
}

export function copySelection(): boolean {
  const st = useEditor.getState();
  const c = S.copyNodes(st.doc, selectedNodes(st));
  if (!c) return false;
  clip = c;
  pasted = 0;
  fromCut = false;
  showToast(tr().selection.copied(c.nodes.length));
  return true;
}

export function cutSelection() {
  const st = useEditor.getState();
  const ids = selectedNodes(st);
  if (!copySelection()) return;
  // 잘라 낸 자리에 그대로 붙일 수 있게 비켜 놓지 않는다
  fromCut = true;
  st.apply((d) => S.deleteMany(d, ids));
}

function pasteFrom(c: S.Clip, dx: number, dy: number) {
  const st = useEditor.getState();
  let ids: string[] = [];
  st.apply((d) => {
    const r = S.pasteClip(d, c, st.layer, dx, dy);
    ids = r.ids;
    return r.doc;
  });
  st.selectNodes(ids);
}

export function paste() {
  const st = useEditor.getState();
  if (!clip || st.mode !== "edit") return;
  pasted++;
  // 다른 레이어면 같은 자리에(레이어를 따라 겹쳐 그리기), 같은 레이어면 비켜서
  const k = clip.layer === st.layer && !fromCut ? pasted : pasted - 1;
  pasteFrom(clip, k * OFFSET, k * OFFSET);
}

export function duplicate() {
  const st = useEditor.getState();
  const c = S.copyNodes(st.doc, selectedNodes(st));
  if (c) pasteFrom(c, OFFSET, OFFSET);
}

export function deleteSelection(): boolean {
  const st = useEditor.getState();
  const ids = selectedNodes(st);
  if (!ids.length) return false;
  st.apply((d) => S.deleteMany(d, ids));
  return true;
}

export function nudge(dx: number, dy: number) {
  const st = useEditor.getState();
  const ids = selectedNodes(st);
  // 위에 놓인 요소도 같이 — 끌기와 같다
  if (ids.length) st.apply((d) => moveWithRiders(d, ids, dx, dy), "nudge");
}

export function align(how: S.AlignHow) {
  const st = useEditor.getState();
  st.apply((d) => S.alignNodes(d, selectedNodes(st), how));
}

export function distribute(axis: "x" | "y") {
  const st = useEditor.getState();
  st.apply((d) => S.distributeNodes(d, selectedNodes(st), axis));
}
