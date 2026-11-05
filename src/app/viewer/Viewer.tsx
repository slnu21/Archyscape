import { useEffect, useMemo, useRef, useState } from "react";
import { explodeBounds, layerBounds, viewBoxAttr } from "../core/bounds";
import { EDGE_KINDS, LAYER_KINDS, typeInfo } from "../core/catalog";
import { nodeInfo } from "../core/custom";
import { drifts } from "../core/drift";
import { impactOf } from "../core/impact";
import { edgesOfLayer, layerById, layerIndex, nodeById, nodesOfLayer } from "../core/query";
import { uLabel } from "../core/rack";
import { stepLayer } from "../core/scenario";
import type { ArchyDoc } from "../core/types";
import { type ViewerLink, viewerHash } from "../core/viewerHtml";
import { fit, type View, zoomAt } from "../core/viewport";
import { ExplodeScene } from "../ui/ExplodeScene";
import { IconSprite } from "../ui/icons";
import { LayerScene } from "../ui/LayerScene";
import { EXPLODE_ISO, layerColor } from "../ui/theme";

const PLAY_MS = 1400;
const MAX_FIT = 1.2;

/** 읽기 전용 뷰어 — 내보낸 HTML 파일 하나로 레이어·분해도·관계·영향 분석·흐름 재생을 본다 */
export function Viewer({ doc, initial }: { doc: ArchyDoc; initial: ViewerLink }) {
  const firstLayer = doc.layers[Math.min(1, doc.layers.length - 1)].id;
  const [mode, setMode] = useState(initial.mode);
  const [layer, setLayer] = useState(initial.layer && layerById(doc, initial.layer) ? initial.layer : firstLayer);
  const [sel, setSel] = useState(initial.sel && nodeById(doc, initial.sel) ? initial.sel : null);
  const [impactId, setImpactId] = useState(initial.impact && nodeById(doc, initial.impact) ? initial.impact : null);
  const [scenario, setScenario] = useState(doc.scenarios.find((s) => s.id === initial.scenario)?.id ?? doc.scenarios[0]?.id ?? null);
  const [step, setStep] = useState(initial.step ?? -1);
  const [playing, setPlaying] = useState(false);
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 1 });
  const svgRef = useRef<SVGSVGElement>(null);
  const pan = useRef<{ cx: number; cy: number; vx: number; vy: number; moved: boolean } | null>(null);

  const sc = doc.scenarios.find((s) => s.id === scenario) ?? null;
  const cur = sc?.steps[step] ?? null;
  const impact = useMemo(() => (impactId ? impactOf(doc, impactId) : null), [doc, impactId]);
  const li = layerIndex(doc, layer);
  const below = li > 0 ? doc.layers[li - 1].id : null;
  const drift = useMemo(() => new Set(drifts(doc, layer).map((d) => d.id)), [doc, layer]);

  // 주소(#)에 지금 보기를 남긴다 — 링크로 같은 화면을 열 수 있게
  useEffect(() => {
    const h = viewerHash({ mode, layer, sel: sel ?? undefined, impact: impactId ?? undefined, scenario: scenario ?? undefined, step: step >= 0 ? step : undefined });
    history.replaceState(null, "", h || location.pathname + location.search);
  }, [mode, layer, sel, impactId, scenario, step]);

  const fitLayer = () => {
    const el = svgRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const v = fit(layerBounds(doc, layer, 30), { w: r.width, h: r.height }, { left: 20, top: 20, right: 20, bottom: 20 });
    // 요소가 적은 레이어는 카드가 지나치게 커지지 않게 1.2배까지만
    setView(v.k > MAX_FIT ? zoomAt(v, r.width / 2, r.height / 2, MAX_FIT) : v);
  };
  useEffect(() => {
    if (mode === "layer") fitLayer();
  }, [mode, layer]);
  useEffect(() => {
    const onResize = () => mode === "layer" && fitLayer();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  });

  // 단계로 가면 그 단계의 레이어로
  const goStep = (i: number) => {
    if (!sc || i < 0 || i >= sc.steps.length) return;
    setStep(i);
    const L = stepLayer(doc, sc.steps[i]);
    if (L && mode === "layer") setLayer(L);
  };
  useEffect(() => {
    if (!playing || !sc) return;
    const t = setTimeout(() => {
      if (step + 1 < sc.steps.length) goStep(step + 1);
      else setPlaying(false);
    }, step < 0 ? 0 : PLAY_MS);
    return () => clearTimeout(t);
  });

  const onWheel = (ev: React.WheelEvent) => {
    const r = svgRef.current!.getBoundingClientRect();
    setView((v) => zoomAt(v, ev.clientX - r.left, ev.clientY - r.top, v.k * Math.exp(-ev.deltaY * 0.0015)));
  };
  const onPointerDown = (ev: React.PointerEvent) => {
    pan.current = { cx: ev.clientX, cy: ev.clientY, vx: view.x, vy: view.y, moved: false };
    (ev.currentTarget as Element).setPointerCapture(ev.pointerId);
  };
  const onPointerMove = (ev: React.PointerEvent) => {
    const p = pan.current;
    if (!p) return;
    const dx = ev.clientX - p.cx, dy = ev.clientY - p.cy;
    if (Math.abs(dx) + Math.abs(dy) > 3) p.moved = true;
    if (p.moved) setView((v) => ({ ...v, x: p.vx + dx, y: p.vy + dy }));
  };
  const onPointerUp = (ev: React.PointerEvent) => {
    const p = pan.current;
    pan.current = null;
    if (p?.moved) return;
    const id = (ev.target as Element).closest("[data-id]")?.getAttribute("data-id");
    setSel(id ?? null);
  };

  const n = sel ? nodeById(doc, sel) : undefined;
  const pulse = cur && step >= 0 ? cur.to : null;
  const flags = { sel: n ? { type: "node" as const, id: n.id } : null, impact, flow: cur, pulse, drift };

  return (
    <div className="vw">
      <IconSprite />
      <header className="vh">
        <b className="vtitle">{doc.title}</b>
        <div className="seg" role="tablist">
          <button className={mode === "layer" ? "on" : ""} id="vModeLayer" onClick={() => setMode("layer")}>
            레이어
          </button>
          <button className={mode === "explode" ? "on" : ""} id="vModeExplode" onClick={() => setMode("explode")}>
            분해도
          </button>
        </div>
        {sc && (
          <div className="vplay">
            <select id="vScenario" value={scenario ?? ""} onChange={(e) => (setScenario(e.target.value), setStep(-1), setPlaying(false))}>
              {doc.scenarios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <button id="vPrev" title="이전 단계" disabled={step <= 0} onClick={() => (setPlaying(false), goStep(step - 1))}>
              ⏮
            </button>
            <button id="vPlay" className="play" disabled={!sc.steps.length} onClick={() => (playing ? setPlaying(false) : (step + 1 >= sc.steps.length && setStep(-1), setPlaying(true)))}>
              {playing ? "⏸ 정지" : "▶ 재생"}
            </button>
            <button id="vNext" title="다음 단계" disabled={step + 1 >= sc.steps.length} onClick={() => (setPlaying(false), goStep(step + 1))}>
              ⏭
            </button>
            <span className="vcap" id="vCap">
              {cur ? `${step + 1}/${sc.steps.length} · ${cur.label || `${nodeById(doc, cur.from)?.name} → ${nodeById(doc, cur.to)?.name}`}` : `${sc.steps.length}단계`}
            </span>
          </div>
        )}
        <span className="vbrand">Archyscape 뷰어 · 읽기 전용</span>
      </header>

      <div className="vbody">
        <nav className="vlayers" aria-label="레이어">
          {[...doc.layers].reverse().map((L) => {
            const cnt = impact ? nodesOfLayer(doc, L.id).filter((m) => impact.has(m.id)).length : 0;
            return (
              <button
                key={L.id}
                className={`vlayer ${L.id === layer ? "on" : ""}`}
                data-layer={L.id}
                onClick={() => (setLayer(L.id), setMode("layer"))}
                style={{ borderLeftColor: layerColor(doc, L.id) }}
              >
                <b>
                  L{layerIndex(doc, L.id)} · {L.name}
                </b>
                <span className="meta">
                  {LAYER_KINDS[L.kind]} · {nodesOfLayer(doc, L.id).length}개{cnt ? ` · 영향 ${cnt}` : ""}
                </span>
              </button>
            );
          })}
        </nav>

        <main className="vmain">
          {mode === "layer" ? (
            <svg id="vCanvas" ref={svgRef} onWheel={onWheel} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp}>
              <g transform={`translate(${view.x},${view.y}) scale(${view.k})`}>
                {below && (
                  <g className="vghost">
                    <LayerScene doc={doc} layer={below} ghost />
                  </g>
                )}
                <LayerScene doc={doc} layer={layer} flags={{ ...flags, pending: null }} />
              </g>
            </svg>
          ) : (
            <svg
              id="vExplode"
              viewBox={viewBoxAttr(explodeBounds(doc.layers.length, EXPLODE_ISO))}
              onClick={(e) => setSel((e.target as Element).closest("[data-id]")?.getAttribute("data-id") ?? null)}
              onDoubleClick={(e) => {
                const id = (e.target as Element).closest("[data-id]")?.getAttribute("data-id");
                const m = id ? nodeById(doc, id) : undefined;
                if (m) (setLayer(m.layer), setMode("layer"));
              }}
            >
              <ExplodeScene doc={doc} flags={{ layer, sel: flags.sel, impact, flow: cur, pulse }} />
            </svg>
          )}
          <div className="vhint">{mode === "layer" ? "휠 확대 · 끌어서 이동 · 요소를 누르면 관계" : "요소를 두 번 누르면 그 레이어로"}</div>
        </main>

        <aside className="vside" id="vSide">
          {n ? (
            <NodeInfo doc={doc} id={n.id} impactOn={impactId === n.id} onImpact={() => setImpactId(impactId === n.id ? null : n.id)} onGo={(id) => (setSel(id), setLayer(nodeById(doc, id)!.layer))} />
          ) : (
            <div className="meta">요소를 누르면 정보와 레이어 간 관계가 나옵니다. 영향 분석으로 "이것이 멈추면 무엇이 멈추나"를 봅니다.</div>
          )}
          {impact && impactId && (
            <section className="vimpact" id="vImpact">
              <h3>
                영향 분석 · {nodeById(doc, impactId)?.name} — {impact.size - 1}개
              </h3>
              {[...doc.layers].reverse().map((L) => {
                const ms = nodesOfLayer(doc, L.id).filter((m) => impact.has(m.id) && m.id !== impactId);
                return ms.length ? (
                  <div key={L.id} className="ilay">
                    <b style={{ color: layerColor(doc, L.id) }}>{L.name}</b>
                    {ms.map((m) => (
                      <span key={m.id} className="tag" onClick={() => (setSel(m.id), setLayer(m.layer))}>
                        {m.name}
                      </span>
                    ))}
                  </div>
                ) : null;
              })}
              <button className="btn" onClick={() => setImpactId(null)}>
                해제
              </button>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

function NodeInfo({ doc, id, impactOn, onImpact, onGo }: { doc: ArchyDoc; id: string; impactOn: boolean; onImpact: () => void; onGo: (id: string) => void }) {
  const n = nodeById(doc, id)!;
  const look = nodeInfo(doc, n);
  const down = doc.links.filter((l) => l.from === id);
  const up = doc.links.filter((l) => l.to === id);
  const es = edgesOfLayer(doc, n.layer).filter((e) => e.from === id || e.to === id);
  const ref = (other: string, rel: string, dir: string) => (
    <button className="lk" key={dir + other + rel} onClick={() => onGo(other)}>
      {dir} <span className="rel">{rel}</span> {nodeById(doc, other)?.name}
      <em>L{layerIndex(doc, nodeById(doc, other)!.layer)}</em>
    </button>
  );
  return (
    <section id="vNode">
      <h3>{n.name}</h3>
      <dl className="kv">
        <dt>종류</dt>
        <dd>
          {look.label}
          {n.custom ? ` (${typeInfo(n.type).label} 기준)` : ""}
        </dd>
        {n.sub && (
          <>
            <dt>설명</dt>
            <dd>{n.sub}</dd>
          </>
        )}
        <dt>레이어</dt>
        <dd>
          L{layerIndex(doc, n.layer)} · {layerById(doc, n.layer)?.name}
        </dd>
        {n.parent && (
          <>
            <dt>포함</dt>
            <dd>
              {nodeById(doc, n.parent)?.name}
              {n.u ? ` · ${uLabel(n.u)}` : ""}
            </dd>
          </>
        )}
        <dt>ID</dt>
        <dd>
          <code>{n.id}</code>
        </dd>
      </dl>
      <div className="sub">레이어 간 관계</div>
      {down.map((l) => ref(l.to, l.kind, "↓"))}
      {up.map((l) => ref(l.from, l.kind, "↑"))}
      {!down.length && !up.length && <div className="meta">없음</div>}
      {es.length > 0 && <div className="sub">같은 레이어 연결</div>}
      {es.map((e) => ref(e.from === id ? e.to : e.from, EDGE_KINDS[e.kind], e.from === id ? "→" : "←"))}
      <button className={`btn wide ${impactOn ? "on" : ""}`} id="vImpactBtn" onClick={onImpact}>
        {impactOn ? "영향 분석 끄기" : "영향 분석 — 이것이 멈추면?"}
      </button>
    </section>
  );
}
