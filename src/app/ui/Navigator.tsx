import { useDeferredValue, useMemo } from "react";
import * as C from "../core/commands";
import { FLOOR_H, FLOOR_W } from "../core/catalog";
import { box, isGroup, pointsAttr, project, projectBox, type Iso } from "../core/geometry";
import { impactOf } from "../core/impact";
import { nodesOfLayer } from "../core/query";
import { tr } from "../i18n";
import { useEditor } from "../store/editor";
import { chooseFold, useSession } from "./session";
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
  const folded = useSession((s) => s.navFolded);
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
    set({ layer: id, sel: null, pending: null });
    setTimeout(() => {
      const inp = document.getElementById("pLName") as HTMLInputElement | null;
      inp?.focus();
      inp?.select();
    }, 30);
  };

  return (
    <div id="nav" className={folded ? "folded" : ""}>
      <div className="nh">
        {/* 접으면 지금 레이어만 한 줄로 — 캔버스를 가리지 않게 */}
        <span>{folded ? `L${doc.layers.findIndex((L) => L.id === layer)} · ${doc.layers.find((L) => L.id === layer)?.name ?? ""}` : tr().nav.title}</span>
        <span className="nhb">
          {!folded && (
            <button id="navAdd" title={tr().nav.add} aria-label={tr().nav.add} onClick={addLayer}>
              ＋
            </button>
          )}
          <button id="navFold" title={folded ? tr().nav.unfold : tr().nav.fold} aria-label={folded ? tr().nav.unfold : tr().nav.fold} onClick={() => void chooseFold("navFolded", !folded)}>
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
