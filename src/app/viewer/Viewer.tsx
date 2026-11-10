import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { refName } from "../core/ref";
import { explodeBounds, layerBounds, viewBoxAttr } from "../core/bounds";
import { explodeGeo } from "../core/explode";

import { nodeInfo } from "../core/custom";
import { tipAttrs } from "../core/attrs";
import { endpointLabel, endpointsOf } from "../core/endpoints";
import { AttrTip, hoverTarget } from "../ui/AttrTip";
import { edgeKindLabel, layerKindLabel, tr, typeLabel } from "../i18n";
import { drifts } from "../core/drift";
import { impactOf } from "../core/impact";
import { edgesOfLayer, layerById, layerIndex, nodeById, nodesOfLayer } from "../core/query";
import { uLabel } from "../core/rack";
import { offLayerBranches, stepLayer, stepPaths } from "../core/scenario";
import { isSpeed, nextSpeed, speedLabel, type Speed } from "../core/speed";
import type { ArchyDoc } from "../core/types";
import { type ViewerLink, viewerHash } from "../core/viewerHtml";
import { fit, type View, zoomAt } from "../core/viewport";
import { ExplodeScene } from "../ui/ExplodeScene";
import { FlowRun, GAP_MS } from "../ui/FlowRun";
import { useExplodeView } from "../ui/useExplodeView";
import { IconSprite } from "../ui/icons";
import { LayerScene } from "../ui/LayerScene";
import { EXPLODE_ISO, layerColor } from "../ui/theme";

const MAX_FIT = 1.2;

/** 상세 파일 묶음을 오가는 뷰어 — ↗ 로 들어가고, 위쪽 경로로 돌아온다. 묶음이 없으면 문서 하나 */
export function ViewerHost({ docs, links, root, initial }: { docs: Record<string, ArchyDoc>; links: Record<string, Record<string, string>>; root: string; initial: ViewerLink }) {
  const start = initial.file && docs[initial.file] ? initial.file : root;
  const [trail, setTrail] = useState<string[]>(start === root ? [root] : [root, start]);
  /** 주소의 # 는 처음 연 파일에만 */
  const [first, setFirst] = useState(true);
  const cur = trail[trail.length - 1];
  const open = (key: string) => {
    if (!docs[key]) return;
    setFirst(false);
    setTrail((t) => (t.includes(key) ? t.slice(0, t.indexOf(key) + 1) : [...t, key]));
  };
  useEffect(() => {
    document.title = tr().viewer.title(docs[cur].title);
  }, [cur]);
  return (
    <Viewer
      key={cur}
      doc={docs[cur]}
      initial={first ? { ...initial, file: undefined } : { mode: "layer" }}
      fileKey={cur === root ? undefined : cur}
      links={links[cur] ?? {}}
      trail={trail.map((k) => ({ key: k, title: docs[k].title }))}
      onOpen={open}
    />
  );
}

interface FileNav {
  /** 상세 파일 key — 맨 위 문서면 없음(주소 # 에 남긴다) */
  fileKey?: string;
  /** 요소 id → 묶음 안 상세 파일 key */
  links?: Record<string, string>;
  trail?: { key: string; title: string }[];
  onOpen?: (key: string) => void;
}

/** 읽기 전용 뷰어 — 내보낸 HTML 파일 하나로 레이어·분해도·관계·영향 분석·흐름 재생을 본다 */
export function Viewer({ doc, initial, fileKey, links = {}, trail = [], onOpen }: { doc: ArchyDoc; initial: ViewerLink } & FileNav) {
  const firstLayer = doc.layers[Math.min(1, doc.layers.length - 1)].id;
  const [mode, setMode] = useState(initial.mode);
  const [layer, setLayer] = useState(initial.layer && layerById(doc, initial.layer) ? initial.layer : firstLayer);
  const [sel, setSel] = useState(initial.sel && nodeById(doc, initial.sel) ? initial.sel : null);
  const [impactId, setImpactId] = useState(initial.impact && nodeById(doc, initial.impact) ? initial.impact : null);
  const [scenario, setScenario] = useState(doc.scenarios.find((s) => s.id === initial.scenario)?.id ?? doc.scenarios[0]?.id ?? null);
  const [step, setStep] = useState(initial.step ?? -1);
  const [playing, setPlaying] = useState(false);
  /** 점을 다시 움직이는 표(0 = 아직 재생 안 함) · 점이 도착했는지(도착해야 깜빡임) */
  const [run, setRun] = useState(0);
  const [arrived, setArrived] = useState(true);
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const gapTimer = useRef(0);
  // 배속은 이 브라우저에만 기억(없어도 동작)
  const [speed, setSpeedState] = useState<Speed>(() => {
    try {
      const v = Number(localStorage.getItem("archyscape.viewer.speed"));
      return isSpeed(v) ? v : 1;
    } catch {
      return 1;
    }
  });
  const setSpeed = (v: Speed) => {
    setSpeedState(v);
    try {
      localStorage.setItem("archyscape.viewer.speed", String(v));
    } catch {
      /* 저장 못 해도 이번엔 쓴다 */
    }
  };
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 1 });
  const [allAttrs, setAllAttrs] = useState(false);
  const [follow, setFollow] = useState(true);
  const [hover, setHover] = useState<{ id: string; x: number; y: number } | null>(null);
  const attrMode = allAttrs ? "always" : "hover";
  const svgRef = useRef<SVGSVGElement>(null);
  const pan = useRef<{ cx: number; cy: number; vx: number; vy: number; moved: boolean } | null>(null);

  const sc = doc.scenarios.find((s) => s.id === scenario) ?? null;
  const cur = sc?.steps[step] ?? null;
  const impact = useMemo(() => (impactId ? impactOf(doc, impactId) : null), [doc, impactId]);
  const li = layerIndex(doc, layer);
  const below = li > 0 ? doc.layers[li - 1].id : null;
  const drift = useMemo(() => new Set(drifts(doc, layer).map((d) => d.id)), [doc, layer]);
  const t = tr().viewer, tl = tr().timeline;

  // 주소(#)에 지금 보기를 남긴다 — 링크로 같은 화면을 열 수 있게
  useEffect(() => {
    const h = viewerHash({ mode, file: fileKey, layer, sel: sel ?? undefined, impact: impactId ?? undefined, scenario: scenario ?? undefined, step: step >= 0 ? step : undefined });
    history.replaceState(null, "", h || location.pathname + location.search);
  }, [mode, fileKey, layer, sel, impactId, scenario, step]);

  const fitLayer = () => {
    const el = svgRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const v = fit(layerBounds(doc, layer, 30, attrMode), { w: r.width, h: r.height }, { left: 20, top: 20, right: 20, bottom: 20 });
    // 요소가 적은 레이어는 카드가 지나치게 커지지 않게 1.2배까지만
    setView(v.k > MAX_FIT ? zoomAt(v, r.width / 2, r.height / 2, MAX_FIT) : v);
  };
  useEffect(() => {
    if (mode === "layer") fitLayer();
  }, [mode, layer, allAttrs]);
  useEffect(() => {
    const onResize = () => mode === "layer" && fitLayer();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  });

  // 단계로 가면 그 단계의 레이어로 — 점이 움직이고, 도착하면 다음 단계(재생 중)
  const goStep = (i: number) => {
    if (!sc || i < 0 || i >= sc.steps.length) return;
    clearTimeout(gapTimer.current);
    setStep(i);
    setRun((r) => r + 1);
    setArrived(false);
    const L = stepLayer(doc, sc.steps[i]);
    if (L && mode === "layer") setLayer(L);
  };
  const stepRef = useRef(step);
  stepRef.current = step;
  const onArrive = () => {
    setArrived(true);
    if (!playingRef.current || !sc) return;
    gapTimer.current = window.setTimeout(() => {
      if (!playingRef.current) return;
      if (stepRef.current + 1 < sc.steps.length) goStepRef.current(stepRef.current + 1);
      else setPlaying(false);
    }, GAP_MS / speed);
  };
  const goStepRef = useRef(goStep);
  goStepRef.current = goStep;
  const play = () => {
    if (!sc) return;
    if (playing) return (clearTimeout(gapTimer.current), setPlaying(false));
    setPlaying(true);
    goStep(step + 1 < sc.steps.length ? step + 1 : 0);
  };
  const flowPaths = useMemo(() => {
    if (!cur || run === 0) return [];
    return stepPaths(doc, cur, mode === "explode" ? { iso: explodeGeo(doc, EXPLODE_ISO).iso } : { shown: layer });
  }, [cur, run, mode, layer, doc]);
  const ex = useExplodeView(explodeBounds(doc.layers.length, explodeGeo(doc, EXPLODE_ISO)));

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
    if (!p) {
      const h = hoverTarget(ev, doc);
      if (h?.id !== hover?.id) setHover(h);
      return;
    }
    if (hover) setHover(null);
    const dx = ev.clientX - p.cx, dy = ev.clientY - p.cy;
    if (Math.abs(dx) + Math.abs(dy) > 3) p.moved = true;
    if (p.moved) setView((v) => ({ ...v, x: p.vx + dx, y: p.vy + dy }));
  };
  const onPointerUp = (ev: React.PointerEvent) => {
    const p = pan.current;
    pan.current = null;
    if (p?.moved) return;
    // 누르는 동안 svg 가 포인터를 붙잡으면 대상이 svg 가 된다 — 그때는 그 자리의 요소를 다시 찾는다
    const at = ev.target === ev.currentTarget ? (document.elementFromPoint(ev.clientX, ev.clientY) ?? (ev.target as Element)) : (ev.target as Element);
    const ref = at.closest("[data-ref]")?.getAttribute("data-ref");
    if (ref && links[ref]) return onOpen?.(links[ref]);
    const id = at.closest("[data-id]")?.getAttribute("data-id");
    setSel(id ?? null);
  };

  const n = sel ? nodeById(doc, sel) : undefined;
  const pulse = cur && step >= 0 && arrived ? cur.to : null;
  /** 레이어 화면에서 다른 레이어로 가는 동시 갈래 — 레이어 목록에 ⑂ 표시 */
  const forks = mode === "layer" && cur && step >= 0 ? offLayerBranches(doc, cur, layer) : null;
  const flowDot = flowPaths.length > 0 && <FlowRun paths={flowPaths} r={mode === "layer" ? 6 : 4.5} token={`${run}:${mode}`} speed={speed} onArrive={onArrive} onFrame={mode === "explode" && follow ? ex.follow : undefined} />;
  const flags = { sel: n ? { type: "node" as const, id: n.id } : null, impact, flow: cur, pulse, drift };

  return (
    <div className="vw">
      <IconSprite />
      <header className="vh">
        {trail.length > 1 && (
          <nav className="vtrail" id="vTrail">
            <button className="btn" id="vBack" title={t.back} onClick={() => onOpen?.(trail[trail.length - 2].key)}>
              ←
            </button>
            {trail.slice(0, -1).map((x) => (
              <span key={x.key}>
                <button className="linkbtn" onClick={() => onOpen?.(x.key)}>
                  {x.title}
                </button>
                <span className="csep">›</span>
              </span>
            ))}
          </nav>
        )}
        <b className="vtitle">{doc.title}</b>
        <div className="seg" role="tablist">
          <button className={mode === "layer" ? "on" : ""} id="vModeLayer" onClick={() => setMode("layer")}>
            {t.layers}
          </button>
          <button className={mode === "explode" ? "on" : ""} id="vModeExplode" onClick={() => setMode("explode")}>
            {t.explode}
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
            <button id="vPrev" title={tl.prev} disabled={step <= 0} onClick={() => (setPlaying(false), goStep(step - 1))}>
              ⏮
            </button>
            <button id="vPlay" className="play" disabled={!sc.steps.length} onClick={play}>
              {playing ? tl.stop : tl.play}
            </button>
            <button id="vNext" title={tl.next} disabled={step + 1 >= sc.steps.length} onClick={() => (setPlaying(false), goStep(step + 1))}>
              ⏭
            </button>
            <button id="vSpeed" title={tl.speedTip} aria-label={`${tl.speedTip} ${speedLabel(speed)}`} onClick={() => setSpeed(nextSpeed(speed))}>
              {speedLabel(speed)}
            </button>
            {mode === "explode" && (
              <label className="vattrs" title={tr().badge.followTip}>
                <input id="vFollow" type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} /> {tr().badge.follow}
              </label>
            )}
            <span className="vcap" id="vCap">
              {cur ? `${step + 1}/${sc.steps.length} · ${cur.label || `${nodeById(doc, cur.from)?.name} → ${nodeById(doc, cur.to)?.name}`}${cur.also?.length ? ` · ⑂${cur.also.length + 1}` : ""}` : t.steps(sc.steps.length)}
            </span>
          </div>
        )}
        {doc.nodes.some((m) => tipAttrs(m).length) && (
          <label className="vattrs">
            <input id="vAllAttrs" type="checkbox" checked={allAttrs} onChange={(e) => setAllAttrs(e.target.checked)} /> {tr().attrs.viewerAll}
          </label>
        )}
        <span className="vbrand">{t.brand}</span>
      </header>

      <div className="vbody">
        <nav className="vlayers" aria-label={t.layers}>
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
                  {t.layerMeta(layerKindLabel(L.kind), nodesOfLayer(doc, L.id).length, cnt)}
                  {forks?.get(L.id) ? <b className="vfork" title={tl.forkTip}> ⑂ {forks.get(L.id)}</b> : null}
                </span>
              </button>
            );
          })}
        </nav>

        <main className="vmain">
          {mode === "layer" ? (
            <svg id="vCanvas" ref={svgRef} onWheel={onWheel} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerLeave={() => setHover(null)}>
              <g transform={`translate(${view.x},${view.y}) scale(${view.k})`}>
                {below && (
                  <g className="vghost">
                    <LayerScene doc={doc} layer={below} ghost />
                  </g>
                )}
                <LayerScene doc={doc} layer={layer} flags={{ ...flags, pending: null }} attrMode={attrMode} />
                {flowDot}
              </g>
            </svg>
          ) : (
            <svg
              id="vExplode"
              ref={ex.svgRef}
              className={ex.zoomed ? "zoomed" : ""}
              viewBox={viewBoxAttr(ex.rect)}
              {...ex.handlers}
              onClick={(e) => !ex.dragged() && setSel((e.target as Element).closest("[data-id]")?.getAttribute("data-id") ?? null)}
              onDoubleClick={(e) => {
                const id = (e.target as Element).closest("[data-id]")?.getAttribute("data-id");
                const m = id ? nodeById(doc, id) : undefined;
                if (m) (setLayer(m.layer), setMode("layer"));
                else ex.setVb(null);
              }}
            >
              <ExplodeScene doc={doc} flags={{ layer, sel: flags.sel, impact, flow: cur, pulse }} />
              {flowDot}
            </svg>
          )}
          {hover && mode === "layer" && <AttrTip doc={doc} id={hover.id} x={hover.x} y={hover.y} />}
          <div className="vhint">{mode === "layer" ? t.hintLayer : t.hintExplode}</div>
        </main>

        <aside className="vside" id="vSide">
          {n ? (
            <NodeInfo doc={doc} id={n.id} impactOn={impactId === n.id} onImpact={() => setImpactId(impactId === n.id ? null : n.id)} onGo={(id) => (setSel(id), setLayer(nodeById(doc, id)!.layer))} linked={links[n.id]} onOpen={onOpen} />
          ) : (
            <div className="meta">{t.sideEmpty}</div>
          )}
          {impact && impactId && (
            <section className="vimpact" id="vImpact">
              <h3>
                {t.impact(nodeById(doc, impactId)?.name ?? "", impact.size - 1)}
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
                {tr().panel.clear}
              </button>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

function NodeInfo({ doc, id, impactOn, onImpact, onGo, linked, onOpen }: { doc: ArchyDoc; id: string; impactOn: boolean; onImpact: () => void; onGo: (id: string) => void; linked?: string; onOpen?: (key: string) => void }) {
  const n = nodeById(doc, id)!;
  const look = nodeInfo(doc, n);
  const t = tr().viewer, c = tr().common;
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
        <dt>{c.kind}</dt>
        <dd>
          {look.label}
          {n.custom ? t.basedOn(typeLabel(n.type)) : ""}
        </dd>
        {n.sub && (
          <>
            <dt>{c.description}</dt>
            <dd>{n.sub}</dd>
          </>
        )}
        <dt>{c.layer}</dt>
        <dd>
          L{layerIndex(doc, n.layer)} · {layerById(doc, n.layer)?.name}
        </dd>
        {n.parent && (
          <>
            <dt>{c.contains}</dt>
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
        {endpointsOf(n).length > 0 && (
          <>
            <dt>{tr().endpoints.title}</dt>
            <dd className="veps">{endpointsOf(n).map(endpointLabel).join(" · ")}</dd>
          </>
        )}
        {tipAttrs(n).map((a, i) => (
          <Fragment key={i}>
            <dt>{a.key}</dt>
            <dd>{a.value}</dd>
          </Fragment>
        ))}
      </dl>
      <div className="sub">{tr().panel.links}</div>
      {down.map((l) => ref(l.to, l.kind, "↓"))}
      {up.map((l) => ref(l.from, l.kind, "↑"))}
      {!down.length && !up.length && <div className="meta">{c.none}</div>}
      {es.length > 0 && <div className="sub">{t.sameLayer}</div>}
      {es.map((e) => ref(e.from === id ? e.to : e.from, edgeKindLabel(e.kind), e.from === id ? "→" : "←"))}
      {n.ref &&
        (linked ? (
          <button className="btn wide" id="vOpenLinked" onClick={() => onOpen?.(linked)}>
            {t.openLinked(refName(n.ref))}
          </button>
        ) : (
          <div className="meta" style={{ marginTop: 10 }}>
            ↗ {refName(n.ref)} — {t.noLinked}
          </div>
        ))}
      <button className={`btn wide ${impactOn ? "on" : ""}`} id="vImpactBtn" onClick={onImpact}>
        {impactOn ? t.impactOff : t.impactOn}
      </button>
    </section>
  );
}
