// 팔레트 항목 넣기 — 캔버스에 끌어 놓기·팔레트 클릭·Enter 공용(Canvas·Palette 가 함께 써서 서로 import 하지 않게 따로 둔다).

import { anchorDrop } from "../core/anchor";
import * as C from "../core/commands";
import { NODE_TYPES } from "../core/catalog";
import { addCustomNode, customTypeById } from "../core/custom";
import { placeFromLibrary } from "../core/library";
import { layerIndex } from "../core/query";
import { fitStack, newGrowLog } from "../core/stack";
import type { ArchyDoc } from "../core/types";
import { toWorld } from "../core/viewport";
import { linkKindLabel, tr } from "../i18n";
import { refLayerOf, useEditor } from "../store/editor";
import { growNote } from "./growNote";
import { useSession } from "./session";
import { showToast } from "./Toast";
import { stagePad } from "./stagePad";

/** 끌어 놓기 데이터 — 사용자 개체는 "custom:<id>" */
export const CUSTOM_DRAG = "custom:";
/** 라이브러리 항목은 "lib:<이름>" */
export const LIB_DRAG = "lib:";

/**
 * 팔레트 항목(spec = 종류 키 · custom:<id> · lib:<이름>)을 월드 좌표 p 에 넣는다.
 * 아래 레이어를 비춰 보고 있으면 그 자리의 아래 요소에 맞추고 관계를 만든다(free = Shift 면 안 함). 넣은 id, 못 넣으면 null.
 */
export function placeItem(spec: string, p: { x: number; y: number }, free = false): string | null {
  const st = useEditor.getState();
  const customId = spec.startsWith(CUSTOM_DRAG) ? spec.slice(CUSTOM_DRAG.length) : null;
  const libDef = spec.startsWith(LIB_DRAG) ? useSession.getState().library.find((d) => d.label === spec.slice(LIB_DRAG.length)) : undefined;
  if (!NODE_TYPES[spec] && !(customId && customTypeById(st.doc, customId)) && !libDef) return null;
  const ref = refLayerOf(st);
  const anchorRef = ref && layerIndex(st.doc, ref) < layerIndex(st.doc, st.layer) ? ref : null;
  let id = "";
  let linkMsg = "";
  st.apply((d) => {
    const r = (libDef ? placeFromLibrary(d, libDef, st.layer, p) : customId ? addCustomNode(d, customId, st.layer, p) : C.addNode(d, spec, st.layer, p)) as { doc: ArchyDoc; id: string };
    id = r.id;
    if (!anchorRef || free) return r.doc;
    const a = anchorDrop(r.doc, r.id, anchorRef);
    const log = newGrowLog();
    const fitted = a.anchor ? fitStack(a.doc, a.anchor.id, log) : a.doc;
    const grew = growNote(fitted, log);
    if (a.kind && a.anchor) linkMsg = tr().canvas.linkAdded(a.kind, linkKindLabel(a.kind), a.anchor.name) + (grew ? ` · ${grew}` : "");
    return fitted;
  });
  st.select({ type: "node", id });
  if (linkMsg) showToast(`${linkMsg} · ${tr().common.undoHint}`);
  return id;
}

/** 지금 보이는 캔버스 가운데(월드, 레이어 지도·타임라인·뜬 패널을 뺀 자리) — 같은 자리에 이미 요소가 있으면 조금씩 비켜 놓는다 */
export function viewCenter(): { x: number; y: number } {
  const st = useEditor.getState();
  const r = document.getElementById("cv")?.getBoundingClientRect();
  const pad = r && stagePad({ w: r.width, h: r.height });
  const c = r && pad ? toWorld(st.view, (pad.left + r.width - pad.right) / 2, (pad.top + r.height - pad.bottom) / 2) : { x: 590, y: 330 };
  const taken = (x: number, y: number) => st.doc.nodes.some((n) => n.layer === st.layer && Math.abs(n.x - x) < 20 && Math.abs(n.y - y) < 20);
  let x = Math.round(c.x / 10) * 10, y = Math.round(c.y / 10) * 10;
  for (let i = 0; i < 30 && taken(x, y); i++) {
    x += 30;
    y += 30;
  }
  return { x, y };
}

/** 팔레트 클릭·Enter — 화면 가운데에 넣는다 */
export const placeAtCenter = (spec: string) => placeItem(spec, viewCenter());
