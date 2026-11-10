import { useDeferredValue, useMemo, useRef, useState } from "react";
import { nearestCorner } from "../core/layout";
import * as C from "../core/commands";
import { FLOOR_H, FLOOR_W } from "../core/catalog";
import { box, isGroup, pointsAttr, project, projectBox, type Iso } from "../core/geometry";
import { impactOf } from "../core/impact";
import { nodesOfLayer } from "../core/query";
import { offLayerBranches } from "../core/scenario";
import { tr } from "../i18n";
import { useEditor } from "../store/editor";
import { chooseFold, chooseLayout, useSession } from "./session";
import { layerColor } from "./theme";

const NAV_ISO: Iso = { scale: 0.1, gap: 46 };

/** 게임 지도처럼 쌓인 레이어 판. 클릭하면 그 레이어로. */
export function Navigator() {
  // 지도는 늦게 따라와도 된다 — 끄는 동안 캔버스 프레임을 막지 않게(요소 수천 개면 점도 수천 개)
  const doc = useDeferredValue(useEditor((s) => s.doc));
  const layer = useEditor((s) => s.layer);
  const impactId = useEditor((s) => s.impact);
  const set = useEditor((s) => s.set);
  const apply = useEditor((s) => s.apply);
  const impact = useMemo(() => (impactId ? impactOf(doc, impactId) : null), [doc, impactId]);
  // 재생 중인 단계의 동시 갈래가 다른 레이어로 가면 그 레이어에 ∥ 표시(편집 화면은 한 레이어만 보이므로)
  const flow = useEditor((s) => (s.step >= 0 ? s.doc.scenarios.find((x) => x.id === s.scenario)?.steps[s.step] : undefined));
  const forks = useMemo(() => offLayerBranches(doc, flow, layer), [doc, flow, layer]);
  const folded = useSession((s) => s.navFolded);
  const pos = useSession((s) => s.navPos);
  const size = useSession((s) => s.navSize);
  /** 머리줄을 끄는 중 — 놓으면 가까운 모서리로 */
  const [drag, setDrag] = useState<{ dx: number; dy: number } | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const iso = NAV_ISO;
  const n = doc.layers.length;
  const x0 = -FLOOR_H * 0.866 * iso.scale - 6, x1 = FLOOR_W * 0.866 * iso.scale + 158;
  const y0 = -(n - 1) * iso.gap - 18, y1 = (FLOOR_W + FLOOR_H) * 0.5 * iso.scale + 8;

  const addLayer = () => {
    let id = "";
    apply((d) => {
      const r = C.addLayer(d);
      id = r.id;
      return r.doc;
    });
    set({ layer: id, sel: null, pending: null, layerPanel: true });
    setTimeout(() => {
      const inp = document.getElementById("pLName") as HTMLInputElement | null;
      inp?.focus();
      inp?.select();
    }, 30);
  };

  const onDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button") || e.button !== 0) return;
    start.current = { x: e.clientX, y: e.clientY };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    if (start.current) setDrag({ dx: e.clientX - start.current.x, dy: e.clientY - start.current.y });
  };
  const onUp = (e: React.PointerEvent) => {
    const moved = drag && Math.hypot(drag.dx, drag.dy) > 6;
    start.current = null;
    setDrag(null);
    if (!moved) return;
    const stage = document.getElementById("stage")!.getBoundingClientRect();
    void chooseLayout({ navPos: nearestCorner(e.clientX - stage.left, e.clientY - stage.top, stage.width, stage.height) });
  };
  const t = tr().nav;

  return (
    <div
      id="nav"
      className={`pos-${pos} ${size ? `sz-${size}` : ""} ${folded ? "folded" : ""} ${drag ? "dragging" : ""}`}
      style={drag ? { transform: `translate(${drag.dx}px, ${drag.dy}px)` } : undefined}
    >
      <div className="nh" title={t.moveTip} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => ((start.current = null), setDrag(null))}>
        {/* 접으면 지금 레이어만 한 줄로 — 캔버스를 가리지 않게 */}
        <span>{folded ? `L${doc.layers.findIndex((L) => L.id === layer)} · ${doc.layers.find((L) => L.id === layer)?.name ?? ""}` : t.title}</span>
        <span className="nhb">
          {!folded && (
            <button id="navAdd" title={t.add} aria-label={t.add} onClick={addLayer}>
              ＋
            </button>
          )}
          {!folded && (
            <button id="navSize" title={size === "l" ? t.smaller : t.bigger} aria-label={size === "l" ? t.smaller : t.bigger} onClick={() => void chooseLayout({ navSize: size === "l" ? "s" : "l" })}>
              {size === "l" ? "⊖" : "⊕"}
            </button>
          )}
          <button id="navFold" title={folded ? t.unfold : t.fold} aria-label={folded ? t.unfold : t.fold} onClick={() => void chooseFold("navFolded", !folded)}>
            {folded ? "▴" : "▾"}
          </button>
        </span>
      </div>
      {!folded && (
      <svg id="navsvg" viewBox={`${x0} ${y0} ${x1 - x0} ${y1 - y0}`} width={x1 - x0} height={y1 - y0}>
        {doc.layers.map((L, i) => {
          const [rx, ry] = project(FLOOR_W, 0, i, iso);
          const ic = impact ? nodesOfLayer(doc, L.id).filter((m) => impact.has(m.id)).length : 0;
          return (
            <g
              key={L.id}
              className={`np ${L.id === layer ? "on" : ""}`}
              data-layer={L.id}
              style={{ color: layerColor(doc, L.id) }}
              onClick={() => set({ layer: L.id, sel: null, pending: null })}
            >
              <polygon className="npl" points={pointsAttr(projectBox({ x0: 0, y0: 0, x1: FLOOR_W, y1: FLOOR_H }, i, iso))} />
              {nodesOfLayer(doc, L.id).map((m) => {
                if (isGroup(m)) return <polygon key={m.id} className="ng" points={pointsAttr(projectBox(box(m), i, iso))} />;
                const [cx, cy] = project(m.x, m.y, i, iso);
                return <circle key={m.id} className="nd" cx={cx} cy={cy} r={2.3} />;
              })}
              <text x={rx + 12} y={ry + 4}>
                <title>{L.name}</title>
                L{i} {L.name.length > 16 ? L.name.slice(0, 15) + "…" : L.name}
              </text>
              {forks.get(L.id) && (
                <g className="fork">
                  <title>{tr().timeline.forkTip}</title>
                  <circle className="fb" cx={rx + (ic > 0 ? 20 : 2)} cy={ry - 9} r={7} />
                  <text className="fbt" x={rx + (ic > 0 ? 20 : 2)} y={ry - 5.8}>
                    ∥{forks.get(L.id)}
                  </text>
                </g>
              )}
              {ic > 0 && (
                <>
                  <circle className="ib" cx={rx + 2} cy={ry - 9} r={7} />
                  <text className="ibt" x={rx + 2} y={ry - 5.8}>
                    {ic}
                  </text>
                </>
              )}
            </g>
          );
        })}
      </svg>
      )}
    </div>
  );
}
