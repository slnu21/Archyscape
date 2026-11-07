// 캔버스에서 떠 있는 것(레이어 지도·타임라인·뜬 패널)을 뺀 여백 — 화면 맞춤과 "화면 가운데에 넣기"가 같이 쓴다.
// Canvas·place 가 서로 import 하지 않게 따로 둔다.

import { fitPad } from "../core/layout";
import { useSession } from "./session";

export function stagePad(stage: { w: number; h: number }) {
  const nav = document.getElementById("navsvg") ? document.getElementById("nav")!.getBoundingClientRect() : null;
  const tl = document.getElementById("tl")?.getBoundingClientRect();
  const cover = document.querySelector("#panel.float") ? 316 : 0;
  return fitPad(stage, nav && { w: nav.width, h: nav.height, pos: useSession.getState().navPos }, tl?.height ?? 0, cover);
}
