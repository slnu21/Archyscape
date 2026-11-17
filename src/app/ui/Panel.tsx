import { useEffect, useMemo, useState } from "react";
import { aboveType, aboveTypeOn, createAbove, layersAbove, suggestLinkKind } from "../core/anchor";
import { defaultLinkTarget, linkTargets } from "../core/linkTargets";
import * as C from "../core/commands";
import { customTypes, nodeInfo, setNodeCustom } from "../core/custom";
import { drifts } from "../core/drift";
import { alignAllAndFit, alignAndFit, fitStack, newGrowLog, type GrowLog } from "../core/stack";
import { growNote } from "./growNote";
import { showToast } from "./Toast";
import { isRack, rackOf } from "../core/rack";
import { RackSection, UField } from "./RackPanel";
import { addAttr, attrsOf, moveAttr, removeAttr, updateAttr } from "../core/attrs";
import { addEndpoint, DEFAULT_PORT, ENDPOINT_KINDS, endpointLabel, endpointProblem, endpointsOf, KIND_LABEL, removeEndpoint, updateEndpoint } from "../core/endpoints";
import type { EndpointKind } from "../core/types";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { baseName } from "../core/filename";
import { inTauri } from "../platform/docio";
import { connect } from "./connect";
import { chooseLayout, chooseVncViewer, useSession } from "./session";
import { panelMode } from "../core/layout";
import { arrangeGrid, arrangeInside, canArrangeInside } from "../core/arrange";
import { refName } from "../core/ref";
import { openRef, pickRef, unlinkRef } from "./tabs";
import { createDetail, extractToDetail, useLinkedBundle, useRefCheck } from "./detail";
import { crossImpact } from "../core/crossImpact";
import { openFileInTab } from "./tabs";
import { canExtract } from "../core/extract";
import { EDGE_KINDS, LAYER_KINDS, LINK_KINDS, typeInfo } from "../core/catalog";
import { edgeKindLabel, layerKindLabel, linkKindLabel, tr, typeLabel } from "../i18n";
import { Hint } from "./Hint";
import { Rich } from "./Rich";
import { isGroup } from "../core/geometry";
import { impactOf } from "../core/impact";
import { edgesOfLayer, layerById, layerIndex, nodeById, nodesOfLayer } from "../core/query";
import type { ArchyDoc, EdgeKind, LayerKind, LinkKind } from "../core/types";
import { selectedNodes, useEditor } from "../store/editor";
import { align, copySelection, deleteSelection, distribute, duplicate } from "./selectionActions";
import { layerColor } from "./theme";

function jump(id: string) {
  const st = useEditor.getState();
  const n = nodeById(st.doc, id);
  if (n) st.set({ layer: n.layer, sel: { type: "node", id }, pending: null });
}

function NodeRef({ doc, id, rel, dir }: { doc: ArchyDoc; id: string; rel: string; dir: string }) {
  const m = nodeById(doc, id);
  if (!m) return null;
  return (
    <button className="lk" onClick={() => jump(id)}>
      {dir} <span className="rel" title={rel}>{linkKindLabel(rel)}</span> {m.name}
      <em>L{layerIndex(doc, m.layer)}</em>
    </button>
  );
}

/** 앵커에 맞추기 — 커지거나 밀린 게 있으면 알린다(되돌릴 지점 하나) */
function alignWithNote(fn: (d: ArchyDoc, log: GrowLog) => ArchyDoc) {
  const log = newGrowLog();
  let out: ArchyDoc | null = null;
  useEditor.getState().apply((d) => (out = fn(d, log)));
  const g = out ? growNote(out, log) : "";
  if (g) showToast(`${g} · ${tr().common.undoHint}`);
}

function LayerSection() {
  const doc = useEditor((s) => s.doc);
  const layerId = useEditor((s) => s.layer);
  const apply = useEditor((s) => s.apply);
  const L = layerById(doc, layerId);
  const drifted = useMemo(() => drifts(doc, layerId).length, [doc, layerId]);
  const t = tr().panel, c = tr().common;
  if (!L) return null;
  const li = layerIndex(doc, layerId);
  return (
    <section>
      <h3>{t.layer}</h3>
      <label className="fld">
        <span>{c.name}</span>
        <input id="pLName" value={L.name} onChange={(e) => apply((d) => C.updateLayer(d, L.id, { name: e.target.value }), `layer-name:${L.id}`)} />
      </label>
      <label className="fld">
        <span>{c.kind}</span>
        <select value={L.kind} onChange={(e) => apply((d) => C.updateLayer(d, L.id, { kind: e.target.value as LayerKind }))}>
          {Object.keys(LAYER_KINDS).map((k) => (
            <option key={k} value={k}>
              {layerKindLabel(k)}
            </option>
          ))}
        </select>
      </label>
      <div className="meta">
        {t.layerMeta(li, nodesOfLayer(doc, L.id).length, edgesOfLayer(doc, L.id).length)}
      </div>
      {drifted > 0 && (
        <div className="driftnote" id="pDriftLayer">
          {t.driftLayer} <b>{t.driftCount(drifted)}</b>
          <button className="btn" id="pAlignAll" title={t.alignAllTip} aria-label={t.alignAllTip} onClick={() => alignWithNote((d, log) => alignAllAndFit(d, L.id, log))}>
            {t.alignAll}
          </button>
        </div>
      )}
      <div className="row">
        <button className="btn" title={t.upTip} aria-label={t.upTip} disabled={li === doc.layers.length - 1} onClick={() => apply((d) => C.moveLayer(d, L.id, 1))}>
          {t.up}
        </button>
        <button className="btn" title={t.downTip} aria-label={t.downTip} disabled={li === 0} onClick={() => apply((d) => C.moveLayer(d, L.id, -1))}>
          {t.down}
        </button>
        <button
          className="btn danger"
          title={t.deleteLayerTip}
          disabled={doc.layers.length <= 1}
          onClick={() => apply((d) => C.deleteLayer(d, L.id))}
        >
          {c.delete}
        </button>
      </div>
    </section>
  );
}

/** 속성 한 줄 넣고 그 이름 칸으로 */
function addAttrFocus(id: string) {
  useEditor.getState().apply((d) => addAttr(d, id));
  setTimeout(() => ([...document.querySelectorAll("#pAttrs .attrrow .ak")].at(-1) as HTMLInputElement | undefined)?.focus(), 30);
}

/** 자유 속성 — 키·값·📌(카드에 늘 보이기)·순서·삭제 */
function AttrsSection({ id }: { id: string }) {
  const doc = useEditor((s) => s.doc);
  const apply = useEditor((s) => s.apply);
  const list = attrsOf(nodeById(doc, id) ?? {});
  const t = tr().attrs;
  const add = () => addAttrFocus(id);
  return (
    <div id="pAttrs">
      <div className="sub">{t.title}</div>
      <datalist id="attrKeys">
        {t.suggest.map((k) => (
          <option key={k} value={k} />
        ))}
      </datalist>
      {list.map((a, i) => (
        <div className="attrrow" key={i} data-i={i}>
          <input className="ak" list="attrKeys" value={a.key} placeholder={t.keyPh} onChange={(e) => apply((d) => updateAttr(d, id, i, { key: e.target.value }), `attr-k:${id}:${i}`)} />
          <input className="av" value={a.value} placeholder={t.valuePh} onChange={(e) => apply((d) => updateAttr(d, id, i, { value: e.target.value }), `attr-v:${id}:${i}`)} />
          <button className={`x pin ${a.pin ? "on" : ""}`} title={t.pin} aria-label={t.pin} aria-pressed={!!a.pin} onClick={() => apply((d) => updateAttr(d, id, i, { pin: !a.pin }))}>
            📌
          </button>
          <button className="x" title={t.up} aria-label={t.up} disabled={i === 0} onClick={() => apply((d) => moveAttr(d, id, i, -1))}>
            ↑
          </button>
          <button className="x" title={t.remove} aria-label={t.remove} onClick={() => apply((d) => removeAttr(d, id, i))}>
            ✕
          </button>
        </div>
      ))}
      {!list.length && <div className="meta">{t.empty}</div>}
      <button className="btn wide" id="pAttrAdd" onClick={add}>
        {t.add}
      </button>
    </div>
  );
}

/** 상세 파일 — 고르기·열기·빼기. ADR 0003 */
function RefSection({ id }: { id: string }) {
  const ref = useEditor((s) => nodeById(s.doc, id)?.ref);
  const extractable = useEditor((s) => !nodeById(s.doc, id)?.ref && canExtract(s.doc, id));
  const broken = useRefCheck((s) => s.missing.has(id));
  const t = tr().ref;
  return (
    <div id="pRef">
      <div className="sub">{t.title}</div>
      {ref && broken && (
        <div className="umsg" id="pRefBroken">
          {t.broken}
        </div>
      )}
      {ref ? (
        <div className="lkrow">
          <button className="lk" id="pRefOpen" title={`${t.openTip(refName(ref))} · ${ref}`} onClick={() => void openRef(id)}>
            ↗ {refName(ref)}
            <em>{t.open}</em>
          </button>
          <button className="x" id="pRefPick" title={t.change} aria-label={t.change} onClick={() => void pickRef(id)}>
            ✎
          </button>
          <button className="x" id="pRefUnlink" title={t.unlink} aria-label={t.unlink} onClick={() => unlinkRef(id)}>
            ✕
          </button>
        </div>
      ) : (
        <>
          <button className="btn wide" id="pRefNew" style={{ marginTop: 0 }} title={t.createTip} onClick={() => void createDetail(id)}>
            {t.create}
          </button>
          <button className="btn wide" id="pRefPick" style={{ marginTop: 6 }} onClick={() => void pickRef(id)}>
            {t.pick}
          </button>
          {extractable && (
            <button className="btn wide" id="pRefExtract" title={t.extractTip} onClick={() => void extractToDetail(id)}>
              {t.extract}
            </button>
          )}
        </>
      )}
    </div>
  );
}

/** 접속 정보 — 종류·호스트·포트·사용자(SSH), ▶ 로 열기. 비밀번호 칸은 없다. */
function EndpointsSection({ id }: { id: string }) {
  const doc = useEditor((s) => s.doc);
  const apply = useEditor((s) => s.apply);
  const viewer = useSession((s) => s.vncViewer);
  const list = endpointsOf(nodeById(doc, id) ?? {});
  const t = tr().endpoints;
  const pickViewer = async () => {
    if (!inTauri()) return;
    const p = await openDialog({ multiple: false, directory: false, filters: [{ name: t.viewerFilter, extensions: ["exe"] }] });
    if (typeof p === "string") void chooseVncViewer(p);
  };
  return (
    <div id="pEndpoints">
      <div className="sub">{t.title}</div>
      {list.map((e, i) => {
        const problem = endpointProblem(e);
        return (
          <div key={i} className="eprow" data-i={i}>
            <div className="epline">
              <select className="ek" value={e.kind} onChange={(ev) => apply((d) => updateEndpoint(d, id, i, { kind: ev.target.value as EndpointKind }))}>
                {ENDPOINT_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {KIND_LABEL[k]}
                  </option>
                ))}
              </select>
              <input className="eh" value={e.host} placeholder={t.hostPh} spellCheck={false} onChange={(ev) => apply((d) => updateEndpoint(d, id, i, { host: ev.target.value.trim() }), `ep-h:${id}:${i}`)} />
              <input
                className="ep"
                type="number"
                min={1}
                max={65535}
                value={e.port ?? ""}
                placeholder={String(DEFAULT_PORT[e.kind] ?? "")}
                onChange={(ev) => apply((d) => updateEndpoint(d, id, i, { port: ev.target.value ? Number(ev.target.value) : undefined }), `ep-p:${id}:${i}`)}
              />
              <button className="x go" title={t.openTip(endpointLabel(e))} aria-label={t.openTip(endpointLabel(e))} disabled={!!problem} onClick={() => void connect(e)}>
                {t.open}
              </button>
              <button className="x" title={t.remove} aria-label={t.remove} onClick={() => apply((d) => removeEndpoint(d, id, i))}>
                ✕
              </button>
            </div>
            {e.kind === "ssh" && (
              <input className="eu" value={e.user ?? ""} placeholder={t.userPh} spellCheck={false} onChange={(ev) => apply((d) => updateEndpoint(d, id, i, { user: ev.target.value.trim() }), `ep-u:${id}:${i}`)} />
            )}
            {problem && e.host && <div className="umsg">{t.problem[problem]}</div>}
          </div>
        );
      })}
      {!list.length && <div className="meta">{t.empty}</div>}
      {inTauri() && list.some((e) => e.kind === "vnc") && (
        <div className="meta epviewer">
          {t.viewer}: <b title={viewer ?? ""}>{viewer ? baseName(viewer) : t.viewerDefault}</b>{" "}
          <button className="linkbtn" id="pVncPick" onClick={() => void pickViewer()}>
            {t.viewerPick}
          </button>
          {viewer && (
            <button className="linkbtn" onClick={() => void chooseVncViewer(null)}>
              {t.viewerReset}
            </button>
          )}
        </div>
      )}
      <button className="btn wide" id="pEpAdd" onClick={() => apply((d) => addEndpoint(d, id))}>
        {t.add}
      </button>
    </div>
  );
}

function NodeSection({ id }: { id: string }) {
  const doc = useEditor((s) => s.doc);
  const apply = useEditor((s) => s.apply);
  const set = useEditor((s) => s.set);
  const n = nodeById(doc, id)!;
  const look = nodeInfo(doc, n);
  const base = typeInfo(n.type);
  const t = tr().panel, c = tr().common;
  // 같은 성격(그룹/일반)의 내 개체로만 바꿀 수 있다
  const mine = customTypes(doc).filter((c) => !!typeInfo(c.base).group === !!base.group);
  const nli = layerIndex(doc, n.layer);
  const down = doc.links.filter((l) => l.from === n.id);
  const up = doc.links.filter((l) => l.to === n.id);
  const es = doc.edges.filter((e) => e.from === n.id || e.to === n.id);
  // 관계 대상 = 아래 레이어 어디든(가까운 레이어부터). 기본은 같은 자리에 쌓인 요소
  const belowGroups = useMemo(() => linkTargets(doc, n.id), [doc, n.id]);
  const above = doc.layers[nli + 1];
  const [linkTo, setLinkTo] = useState("");
  const [kindPicked, setKindPicked] = useState<LinkKind | null>(null);
  const target = belowGroups.some((g) => g.nodes.some((m) => m.id === linkTo)) ? linkTo : (defaultLinkTarget(doc, n.id) ?? belowGroups[0]?.nodes[0]?.id ?? "");
  const targetNode = nodeById(doc, target);
  // 종류는 고르기 전까지 대상에 맞춰 제안(OS 위 컨테이너 = 실행 위치, 랙 = 설치 위치 …)
  const linkKind: LinkKind = kindPicked ?? (targetNode ? suggestLinkKind(doc, n, targetNode) : "runs-on");
  const drift = drifts(doc, n.layer).find((d) => d.id === n.id);
  const hasAttrs = attrsOf(n).length > 0;
  const hasEps = endpointsOf(n).length > 0;
  /** 상세 파일 칸 — 연결이 없으면 칩을 눌러야 펼친다 */
  const [refOpen, setRefOpen] = useState(false);
  /** 위에 만들기 — up 이 없으면 바로 위 레이어, 있으면 그 레이어(건너뛰기: 물리 서버 위 Docker 등) */
  const makeAbove = (up = above?.id) => {
    let made: string | null = null;
    apply((d) => {
      const r = createAbove(d, n.id, up);
      made = r.id;
      // 이미 위에 놓인 게 있으면 격자로 나란히(앵커가 커진다)
      return r.id ? fitStack(r.doc, n.id) : r.doc;
    });
    if (made && up) set({ layer: up, sel: { type: "node", id: made } });
  };
  const ups = layersAbove(doc, n.id);
  const [aboveOpen, setAboveOpen] = useState(false);

  return (
    <section>
      <h3>{t.node}</h3>
      <label className="fld">
        <span>{c.name}</span>
        <input id="pName" value={n.name} onChange={(e) => apply((d) => C.updateNode(d, n.id, { name: e.target.value }), `node-name:${n.id}`)} />
      </label>
      {!isGroup(n) && (
        <label className="fld">
          <span>{c.description}</span>
          <input id="pSub" value={n.sub ?? ""} placeholder={look.label} onChange={(e) => apply((d) => C.updateNode(d, n.id, { sub: e.target.value || undefined }), `node-sub:${n.id}`)} />
        </label>
      )}
      {/* 자주 쓰는 동작은 위에 — 아래 칸이 길어도 스크롤 없이 */}
      <div className="pacts" id="pActs">
        <button className="btn" id="pImpact" onClick={() => set({ impact: n.id })}>
          {t.impact}
        </button>
        {above && (
          <span className="split">
            <button className="btn" id="pAbove" title={`${t.above(nli + 1, typeLabel(aboveType(n.type)))} — ${t.aboveTip}`} onClick={() => makeAbove()}>
              {t.aboveShort(nli + 1, typeLabel(aboveType(n.type)))}
            </button>
            {ups.length > 1 && (
              <button className="btn more" id="pAboveMore" title={t.aboveMore} aria-label={t.aboveMore} aria-expanded={aboveOpen} onClick={() => setAboveOpen(!aboveOpen)}>
                ▾
              </button>
            )}
          </span>
        )}
        {canArrangeInside(doc, n.id) && (
          <button
            className="btn"
            id="pArrange"
            title={t.arrangeTip}
            onClick={() => {
              apply((d) => arrangeInside(d, n.id));
              showToast(`${t.arranged(doc.nodes.filter((m) => m.parent === n.id).length)} · ${c.undoHint}`);
            }}
          >
            {t.arrange}
          </button>
        )}
        <button className="btn danger" id="pDel" onClick={() => apply((d) => C.deleteNode(d, n.id))}>
          {c.delete}
        </button>
      </div>
      {aboveOpen && ups.length > 1 && (
        <div className="abovemenu" id="pAboveMenu" role="menu">
          {ups.map((L) => (
            <button key={L.id} className="lk" role="menuitem" data-layer={L.id} onClick={() => (setAboveOpen(false), makeAbove(L.id))}>
              ↑ L{layerIndex(doc, L.id)} · {L.name} <span className="rel">{typeLabel(aboveTypeOn(doc, n, L.id))}</span>
            </button>
          ))}
        </div>
      )}
      <dl className="kv">
        <dt>{c.kind}</dt>
        <dd>
          {mine.length > 0 ? (
            <select
              id="pCustom"
              className="inl"
              value={n.custom ?? ""}
              title={tr().custom.changeTip}
              onChange={(e) => apply((d) => setNodeCustom(d, n.id, e.target.value || null))}
            >
              <option value="">{typeLabel(n.type)}</option>
              {mine.map((ct) => (
                <option key={ct.id} value={ct.id}>
                  {ct.label}
                  {tr().custom.mineSuffix}
                </option>
              ))}
            </select>
          ) : (
            look.label
          )}
        </dd>
        <dt>{c.layer}</dt>
        <dd>
          L{nli} · {layerById(doc, n.layer)?.name}
        </dd>
        {n.parent && (
          <>
            <dt>{c.contains}</dt>
            <dd>{nodeById(doc, n.parent)?.name}</dd>
          </>
        )}
        <dt>ID</dt>
        <dd>
          <code>{n.id}</code>
        </dd>
      </dl>
      {(!hasAttrs || !hasEps || (!n.ref && !refOpen)) && (
        <div className="pchips" id="pChips">
          {!hasAttrs && (
            <button className="chip" id="pAttrAdd" title={tr().attrs.empty} onClick={() => addAttrFocus(n.id)}>
              ＋ {tr().attrs.title}
            </button>
          )}
          {!hasEps && (
            <button className="chip" id="pEpAdd" title={tr().endpoints.empty} onClick={() => apply((d) => addEndpoint(d, n.id))}>
              ＋ {tr().endpoints.title}
            </button>
          )}
          {!n.ref && !refOpen && (
            <button className="chip" id="pRefShow" title={tr().ref.hint} onClick={() => setRefOpen(true)}>
              ＋ {tr().ref.title}
            </button>
          )}
        </div>
      )}
      {hasAttrs && <AttrsSection id={n.id} />}
      {hasEps && <EndpointsSection id={n.id} />}
      {(n.ref || refOpen) && <RefSection id={n.id} />}
      {isRack(n) && <RackSection id={n.id} />}
      {rackOf(doc, n.id) && <UField key={n.id} id={n.id} />}

      <div className="sub">
        {t.links} <Hint id="pLinksHelp" text={t.linksHelp} />
      </div>
      {down.map((l) => (
        <div className="lkrow" key={l.id}>
          <NodeRef doc={doc} id={l.to} rel={l.kind} dir="↓" />
          <button className="x" title={t.deleteLink} aria-label={t.deleteLink} onClick={() => apply((d) => C.deleteLink(d, l.id))}>
            ✕
          </button>
        </div>
      ))}
      {up.map((l) => (
        <div className="lkrow" key={l.id}>
          <NodeRef doc={doc} id={l.from} rel={l.kind} dir="↑" />
          <button className="x" title={t.deleteLink} aria-label={t.deleteLink} onClick={() => apply((d) => C.deleteLink(d, l.id))}>
            ✕
          </button>
        </div>
      ))}
      {!down.length && !up.length && <div className="meta">{t.noneYet}</div>}
      {drift && (
        <div className="driftnote" id="pDrift">
          <Rich text={t.driftNode(drift.kind, nodeById(doc, drift.anchor)?.name ?? "")} />
          <button className="btn" id="pAlign" title={t.alignTip} aria-label={t.alignTip} onClick={() => alignWithNote((d, log) => alignAndFit(d, n.id, log))}>
            {t.align}
          </button>
        </div>
      )}
      {belowGroups.length > 0 && (
        <div className="addl">
          <select id="pLinkTo" value={target} onChange={(e) => setLinkTo(e.target.value)} title={t.belowTip}>
            {belowGroups.map((g) => (
              <optgroup key={g.layer.id} label={`L${g.index} · ${g.layer.name}`}>
                {g.nodes.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <select id="pLinkKind" value={linkKind} onChange={(e) => setKindPicked(e.target.value as LinkKind)} title={linkKindLabel(linkKind)}>
            {Object.keys(LINK_KINDS).map((k) => (
              <option key={k} value={k}>{linkKindLabel(k)}</option>
            ))}
          </select>
          <button
            id="pLinkAdd"
            title={t.addLinkTip}
            onClick={() => {
              if (!target) return;
              apply((d) => C.addLink(d, n.id, target, linkKind).doc);
              setLinkTo("");
              setKindPicked(null);
            }}
          >
            {t.addLink}
          </button>
        </div>
      )}

      <div className="sub">{t.edges(es.length)}</div>
      {es.map((e) => (
        <div className="lkrow" key={e.id}>
          <NodeRef doc={doc} id={e.from === n.id ? e.to : e.from} rel={e.kind} dir={e.from === n.id ? "→" : "←"} />
          <button className="x" title={t.deleteEdge} aria-label={t.deleteEdge} onClick={() => apply((d) => C.deleteEdge(d, e.id))}>
            ✕
          </button>
        </div>
      ))}
      {!es.length && <div className="meta">{t.noEdges}</div>}

    </section>
  );
}

function EdgeSection({ id }: { id: string }) {
  const doc = useEditor((s) => s.doc);
  const apply = useEditor((s) => s.apply);
  const e = doc.edges.find((x) => x.id === id)!;
  const t = tr().panel, c = tr().common;
  return (
    <section>
      <h3>{t.edge}</h3>
      <div className="meta" style={{ marginBottom: 8 }}>
        {nodeById(doc, e.from)?.name} → {nodeById(doc, e.to)?.name}
      </div>
      <label className="fld">
        <span>{c.kind}</span>
        <select id="pEdgeKind" value={e.kind} onChange={(ev) => apply((d) => C.updateEdge(d, e.id, { kind: ev.target.value as EdgeKind }))}>
          {Object.keys(EDGE_KINDS).map((k) => (
            <option key={k} value={k}>
              {edgeKindLabel(k)}
            </option>
          ))}
        </select>
      </label>
      <label className="fld">
        <span>{t.label}</span>
        <input value={e.label ?? ""} placeholder={t.edgeLabelPh} onChange={(ev) => apply((d) => C.updateEdge(d, e.id, { label: ev.target.value || undefined }), `edge-label:${e.id}`)} />
      </label>
      <div className="row">
        <button className="btn danger" onClick={() => apply((d) => C.deleteEdge(d, e.id))}>
          {t.deleteEdge}
        </button>
      </div>
    </section>
  );
}

function MultiSection() {
  const doc = useEditor((s) => s.doc);
  const sel = useEditor((s) => s.sel);
  const multi = useEditor((s) => s.multi);
  const ids = selectedNodes({ sel, multi });
  const selectNodes = useEditor((s) => s.selectNodes);
  const t = tr().panel, c = tr().common;
  const btn = (id: string, label: string, title: string, on: () => void, disabled = false) => (
    <button className="btn" id={id} title={title} aria-label={title} disabled={disabled} onClick={on}>
      {label}
    </button>
  );
  return (
    <section id="pMulti">
      <h3>
        {t.multi(ids.length)} <Hint id="pMultiHelp" text={t.multiHint} />
      </h3>
      <div className="tags">
        {ids.map((id) => (
          <span className="tag" key={id} title={t.onlyThis} onClick={() => selectNodes([id])}>
            {nodeById(doc, id)?.name}
          </span>
        ))}
      </div>
      <div className="sub">{t.align_}</div>
      <div className="row">
        {btn("alL", t.alL[0], t.alL[1], () => align("left"))}
        {btn("alH", t.alH[0], t.alH[1], () => align("hcenter"))}
        {btn("alR", t.alR[0], t.alR[1], () => align("right"))}
      </div>
      <div className="row">
        {btn("alT", t.alT[0], t.alT[1], () => align("top"))}
        {btn("alV", t.alV[0], t.alV[1], () => align("vcenter"))}
        {btn("alB", t.alB[0], t.alB[1], () => align("bottom"))}
      </div>
      <div className="row">
        {btn("dsX", t.dsX[0], t.dsX[1], () => distribute("x"), ids.length < 3)}
        {btn("dsY", t.dsY[0], t.dsY[1], () => distribute("y"), ids.length < 3)}
      </div>
      <div className="row">
        {btn("pGrid", t.grid[0], t.grid[1], () => {
          useEditor.getState().apply((d) => arrangeGrid(d, ids));
          showToast(`${t.arranged(ids.length)} · ${tr().common.undoHint}`);
        })}
      </div>
      <div className="row">
        {btn("mCopy", c.copy, "Ctrl+C", () => copySelection())}
        {btn("mDup", t.duplicate, "Ctrl+D", () => duplicate())}
        <button className="btn danger" id="mDel" title="Del" onClick={() => deleteSelection()}>
          {c.delete}
        </button>
      </div>
    </section>
  );
}

function ImpactSection() {
  const doc = useEditor((s) => s.doc);
  const src = useEditor((s) => s.impact);
  const set = useEditor((s) => s.set);
  const impact = useMemo(() => (src ? impactOf(doc, src) : null), [doc, src]);
  // 상세 파일까지(ADR 0004) — 영향 받은 요소에 걸린 상세 파일은 전체
  const bundle = useLinkedBundle(!!src);
  const cross = useMemo(() => (bundle && impact ? crossImpact(bundle, bundle.files[0].key, impact) : []), [bundle, impact]);
  // 결과는 패널 맨 위 — 아래쪽 "영향 분석" 단추를 눌렀어도 결과가 보이게 올린다
  useEffect(() => {
    if (src) document.getElementById("panel")?.scrollTo({ top: 0 });
  }, [src]);
  if (!src || !impact) return null;
  const t = tr().panel;
  return (
    <section className="impact">
      <h3>{t.impactTitle(nodeById(doc, src)?.name ?? "")}</h3>
      <div className="meta">
        <Rich text={t.impactMeta(impact.size - 1)} />
      </div>
      {[...doc.layers].reverse().map((L) => {
        const ms = nodesOfLayer(doc, L.id).filter((m) => impact.has(m.id));
        if (!ms.length) return null;
        return (
          <div className="ilay" key={L.id}>
            <b style={{ color: layerColor(doc, L.id) }}>
              L{layerIndex(doc, L.id)} · {L.name}
            </b>
            {ms.map((m) => (
              <span className="tag" key={m.id} onClick={() => jump(m.id)}>
                {m.name}
              </span>
            ))}
          </div>
        );
      })}
      {cross.length > 0 && (
        <div className="ilay" id="pImpCross">
          <b>{t.crossTitle}</b>
          {cross.map((c) => (
            <button key={c.key} className="lk" data-file={c.key} title={c.path} onClick={() => void openFileInTab(c.path)}>
              ↗ {c.title}
              <em>{t.crossCount(c.count)}</em>
            </button>
          ))}
          <div className="meta">{t.crossNote}</div>
        </div>
      )}
      <div className="row">
        <button className="btn" id="pImpClear" onClick={() => set({ impact: null })}>
          {t.clear}
        </button>
        <button className="btn" onClick={() => set({ mode: "explode" })}>
          {t.toExplode}
        </button>
      </div>
    </section>
  );
}

/** 지금 패널 모양 — 고정(옆에 붙음)·뜸(볼 것이 있을 때)·닫힘 */
export function usePanelMode() {
  const pinned = useSession((s) => s.panelPinned);
  const sel = useEditor((s) => !!s.sel);
  const impact = useEditor((s) => !!s.impact);
  const layer = useEditor((s) => s.layerPanel);
  return panelMode({ pinned, sel, impact, layer });
}

/** 패널 닫기 = 볼 것 내려놓기(선택·영향 분석·레이어 설정) */
export const closePanel = () => useEditor.getState().set({ sel: null, pending: null, impact: null, layerPanel: false });

export function Panel() {
  const sel = useEditor((s) => s.sel);
  const doc = useEditor((s) => s.doc);
  const many = useEditor((s) => s.multi.length > 0 && s.sel?.type === "node");
  const impactOn = useEditor((s) => !!s.impact);
  const layerPanel = useEditor((s) => s.layerPanel);
  const mode = usePanelMode();
  if (!mode) return null;
  const node = !many && sel?.type === "node" && nodeById(doc, sel.id);
  const edge = sel?.type === "edge" && doc.edges.some((e) => e.id === sel.id);
  const t = tr().panel;
  // 떠 있을 때는 고른 것만 — 레이어 설정은 따로 열었거나 볼 것이 없을 때
  const showLayer = mode === "dock" || layerPanel || (!sel && !impactOn);
  return (
    <aside id="panel" className={mode}>
      <div className="phead">
        <button id="pPin" className={mode === "dock" ? "on" : ""} title={mode === "dock" ? t.unpin : t.pin} aria-label={mode === "dock" ? t.unpin : t.pin} aria-pressed={mode === "dock"} onClick={() => void chooseLayout({ panelPinned: mode !== "dock" })}>
          📌
        </button>
        {mode === "float" && (
          <button id="pClose" title={t.close} aria-label={t.close} onClick={closePanel}>
            ✕
          </button>
        )}
      </div>
      <ImpactSection />
      {showLayer && <LayerSection />}
      {node && <NodeSection key={sel!.id} id={sel!.id} />}
      {many && <MultiSection />}
      {edge && <EdgeSection key={sel!.id} id={sel!.id} />}
    </aside>
  );
}
