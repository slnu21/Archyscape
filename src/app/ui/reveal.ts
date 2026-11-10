// 고른 요소가 편집 화면 밖에 있으면 가운데로 — 배율은 그대로(너무 작으면 1). 보이면 화면을 건드리지 않는다.

import { centerOn } from "../core/find";
import { box } from "../core/geometry";
import { nodeById } from "../core/query";
import { offscreen } from "../core/viewport";
import { useEditor } from "../store/editor";

export function revealNode(id: string) {
  const st = useEditor.getState();
  const n = nodeById(st.doc, id);
  const cv = document.getElementById("cv")?.getBoundingClientRect();
  if (!n || !cv) return;
  const stage = { w: cv.width, h: cv.height };
  if (offscreen(st.view, box(n), stage)) st.set({ view: centerOn(st.doc, id, st.view, stage) });
}
