import { useMemo } from "react";
import { explodeBounds, viewBoxAttr } from "../core/bounds";
import { explodeGeo } from "../core/explode";
import { impactOf } from "../core/impact";
import { nodeById } from "../core/query";
import { useEditor } from "../store/editor";
import { ExplodeScene } from "./ExplodeScene";
import { FlowDot } from "./FlowDot";
import { EXPLODE_ISO } from "./theme";
import { useExplodeView } from "./useExplodeView";
import { useSession } from "./session";
import { revealNode } from "./reveal";

export { ExplodeScene } from "./ExplodeScene";

/** 분해도 — 모든 레이어를 아이소메트릭으로 띄우고 레이어 간 관계를 수직선으로. 휠 = 확대, 빈 곳 끌기 = 이동, 빈 곳 두 번 = 맞춤 */
export function Explode() {
  const doc = useEditor((s) => s.doc);
  const layer = useEditor((s) => s.layer);
  const sel = useEditor((s) => s.sel);
  const impactId = useEditor((s) => s.impact);
  const scenario = useEditor((s) => s.scenario);
  const step = useEditor((s) => s.step);
  const pulse = useEditor((s) => s.pulse);
  const set = useEditor((s) => s.set);
  const impact = useMemo(() => (impactId ? impactOf(doc, impactId) : null), [doc, impactId]);
  const flow = doc.scenarios.find((s) => s.id === scenario)?.steps[step] ?? null;
  const base = explodeBounds(doc.layers.length, explodeGeo(doc, EXPLODE_ISO));
  const view = useExplodeView(base);
  const followDot = useSession((s) => s.followDot);

  const onClick = (ev: React.MouseEvent) => {
    if (view.dragged()) return;
    const t = ev.target as Element;
    const id = t.closest("[data-id]")?.getAttribute("data-id");
    if (id) {
      const node = nodeById(doc, id);
      if (node) set({ sel: { type: "node", id }, layer: node.layer });
      return;
    }
    const lid = t.closest("[data-layer]")?.getAttribute("data-layer");
    if (lid) set({ layer: lid, sel: null, mode: "edit" });
  };

  /** 요소를 두 번 누르면 그 레이어 편집 화면으로, 빈 곳이면 전체 맞춤 */
  const onDoubleClick = (ev: React.MouseEvent) => {
    const id = (ev.target as Element).closest("[data-id]")?.getAttribute("data-id");
    const node = id ? nodeById(doc, id) : undefined;
    if (node) {
      set({ sel: { type: "node", id: node.id }, layer: node.layer, mode: "edit" });
      // 편집 화면은 보던 위치를 지킨다 — 그 요소가 화면 밖일 때만 가운데로(캔버스가 그려진 뒤)
      requestAnimationFrame(() => revealNode(node.id));
    }
    else view.setVb(null);
  };

  return (
    <svg
      id="ex"
      ref={view.svgRef}
      className={view.zoomed ? "zoomed" : ""}
      viewBox={viewBoxAttr(view.rect)}
      preserveAspectRatio="xMidYMid meet"
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      {...view.handlers}
    >
      <ExplodeScene doc={doc} flags={{ layer, sel, impact, flow, pulse }} />
      <FlowDot mode="explode" onFrame={followDot ? view.follow : undefined} />
    </svg>
  );
}
