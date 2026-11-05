import { useMemo, useState } from "react";
import { aboveType, createAbove } from "../core/anchor";
import * as C from "../core/commands";
import { customTypes, nodeInfo, setNodeCustom } from "../core/custom";
import { alignAllDrifts, alignToAnchor, drifts } from "../core/drift";
import { isRack, rackOf } from "../core/rack";
import { RackSection, UField } from "./RackPanel";
import { EDGE_KINDS, LAYER_KINDS, LINK_KINDS, typeInfo } from "../core/catalog";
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
      {dir} <span className="rel">{rel}</span> {m.name}
      <em>L{layerIndex(doc, m.layer)}</em>
    </button>
  );
}

function LayerSection() {
  const doc = useEditor((s) => s.doc);
  const layerId = useEditor((s) => s.layer);
  const apply = useEditor((s) => s.apply);
  const L = layerById(doc, layerId);
  const drifted = useMemo(() => drifts(doc, layerId).length, [doc, layerId]);
  if (!L) return null;
  const li = layerIndex(doc, layerId);
  return (
    <section>
      <h3>현재 레이어</h3>
      <label className="fld">
        <span>이름</span>
        <input id="pLName" value={L.name} onChange={(e) => apply((d) => C.updateLayer(d, L.id, { name: e.target.value }), `layer-name:${L.id}`)} />
      </label>
      <label className="fld">
        <span>종류</span>
        <select value={L.kind} onChange={(e) => apply((d) => C.updateLayer(d, L.id, { kind: e.target.value as LayerKind }))}>
          {Object.entries(LAYER_KINDS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <div className="meta">
        L{li} · 요소 {nodesOfLayer(doc, L.id).length}개 · 연결 {edgesOfLayer(doc, L.id).length}개
      </div>
      {drifted > 0 && (
        <div className="driftnote" id="pDriftLayer">
          아래 요소와 자리가 어긋난 요소 <b>{drifted}개</b>
          <button className="btn" id="pAlignAll" title="관계를 맺은 아래 요소 위로 모두 옮깁니다(그 위에 놓인 요소도 함께)" onClick={() => apply((d) => alignAllDrifts(d, L.id))}>
            ↓ 모두 앵커에 맞추기
          </button>
        </div>
      )}
      <div className="row">
        <button className="btn" title="한 칸 위로" disabled={li === doc.layers.length - 1} onClick={() => apply((d) => C.moveLayer(d, L.id, 1))}>
          ▲ 위로
        </button>
        <button className="btn" title="한 칸 아래로" disabled={li === 0} onClick={() => apply((d) => C.moveLayer(d, L.id, -1))}>
          ▼ 아래로
        </button>
        <button
          className="btn danger"
          title="레이어와 안의 요소 삭제 (Ctrl+Z 로 되돌리기)"
          disabled={doc.layers.length <= 1}
          onClick={() => apply((d) => C.deleteLayer(d, L.id))}
        >
          삭제
        </button>
      </div>
    </section>
  );
}

function NodeSection({ id }: { id: string }) {
  const doc = useEditor((s) => s.doc);
  const apply = useEditor((s) => s.apply);
  const set = useEditor((s) => s.set);
  const n = nodeById(doc, id)!;
  const t = nodeInfo(doc, n);
  const base = typeInfo(n.type);
  // 같은 성격(그룹/일반)의 내 개체로만 바꿀 수 있다
  const mine = customTypes(doc).filter((c) => !!typeInfo(c.base).group === !!base.group);
  const nli = layerIndex(doc, n.layer);
  const down = doc.links.filter((l) => l.from === n.id);
  const up = doc.links.filter((l) => l.to === n.id);
  const es = doc.edges.filter((e) => e.from === n.id || e.to === n.id);
  const below = nli > 0 ? nodesOfLayer(doc, doc.layers[nli - 1].id) : [];
  const above = doc.layers[nli + 1];
  const [linkTo, setLinkTo] = useState("");
  const [linkKind, setLinkKind] = useState<LinkKind>("runs-on");
  const target = below.some((m) => m.id === linkTo) ? linkTo : below[0]?.id ?? "";
  const drift = drifts(doc, n.layer).find((d) => d.id === n.id);

  return (
    <section>
      <h3>선택 요소</h3>
      <label className="fld">
        <span>이름</span>
        <input id="pName" value={n.name} onChange={(e) => apply((d) => C.updateNode(d, n.id, { name: e.target.value }), `node-name:${n.id}`)} />
      </label>
      {!isGroup(n) && (
        <label className="fld">
          <span>설명</span>
          <input id="pSub" value={n.sub ?? ""} placeholder={t.label} onChange={(e) => apply((d) => C.updateNode(d, n.id, { sub: e.target.value || undefined }), `node-sub:${n.id}`)} />
        </label>
      )}
      <dl className="kv">
        <dt>종류</dt>
        <dd>
          {mine.length > 0 ? (
            <select
              id="pCustom"
              className="inl"
              value={n.custom ?? ""}
              title="내 개체로 바꾸기 — 동작은 그 개체의 기준 종류를 따릅니다"
              onChange={(e) => apply((d) => setNodeCustom(d, n.id, e.target.value || null))}
            >
              <option value="">{base.label}</option>
              {mine.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label} (내 개체)
                </option>
              ))}
            </select>
          ) : (
            t.label
          )}
        </dd>
        <dt>레이어</dt>
        <dd>
          L{nli} · {layerById(doc, n.layer)?.name}
        </dd>
        {n.parent && (
          <>
            <dt>포함</dt>
            <dd>{nodeById(doc, n.parent)?.name}</dd>
          </>
        )}
        <dt>ID</dt>
        <dd>
          <code>{n.id}</code>
        </dd>
      </dl>
      {isRack(n) && <RackSection id={n.id} />}
      {rackOf(doc, n.id) && <UField key={n.id} id={n.id} />}

      <div className="sub">레이어 간 관계</div>
      {down.map((l) => (
        <div className="lkrow" key={l.id}>
          <NodeRef doc={doc} id={l.to} rel={l.kind} dir="↓" />
          <button className="x" title="관계 삭제" onClick={() => apply((d) => C.deleteLink(d, l.id))}>
            ✕
          </button>
        </div>
      ))}
      {up.map((l) => (
        <div className="lkrow" key={l.id}>
          <NodeRef doc={doc} id={l.from} rel={l.kind} dir="↑" />
          <button className="x" title="관계 삭제" onClick={() => apply((d) => C.deleteLink(d, l.id))}>
            ✕
          </button>
        </div>
      ))}
      {!down.length && !up.length && <div className="meta">아직 없음</div>}
      {drift && (
        <div className="driftnote" id="pDrift">
          <b>{drift.kind}</b> 관계인 <b>{nodeById(doc, drift.anchor)?.name}</b> 위에 있지 않아요.
          <button className="btn" id="pAlign" title="앵커 위로 옮깁니다(이 요소 위에 놓인 요소도 함께)" onClick={() => apply((d) => alignToAnchor(d, n.id))}>
            ↓ 앵커에 맞추기
          </button>
        </div>
      )}
      {below.length > 0 && (
        <div className="addl">
          <select id="pLinkTo" value={target} onChange={(e) => setLinkTo(e.target.value)} title="아래 레이어 요소">
            {below.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <select value={linkKind} onChange={(e) => setLinkKind(e.target.value as LinkKind)} title={LINK_KINDS[linkKind]}>
            {Object.keys(LINK_KINDS).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
          <button id="pLinkAdd" onClick={() => target && apply((d) => C.addLink(d, n.id, target, linkKind).doc)}>
            ↓ 추가
          </button>
        </div>
      )}

      <div className="sub">같은 레이어 연결 ({es.length})</div>
      {es.map((e) => (
        <div className="lkrow" key={e.id}>
          <NodeRef doc={doc} id={e.from === n.id ? e.to : e.from} rel={e.kind} dir={e.from === n.id ? "→" : "←"} />
          <button className="x" title="연결 삭제" onClick={() => apply((d) => C.deleteEdge(d, e.id))}>
            ✕
          </button>
        </div>
      ))}
      {!es.length && <div className="meta">없음 — 연결선 도구(C)로 잇기</div>}

      {above && (
        <button
          className="btn wide"
          id="pAbove"
          title="바로 위 레이어의 같은 자리에 만들고 관계로 잇기"
          onClick={() => {
            let id: string | null = null;
            apply((d) => {
              const r = createAbove(d, n.id);
              id = r.id;
              return r.doc;
            });
            if (id) set({ layer: above.id, sel: { type: "node", id } });
          }}
        >
          ↑ 위 레이어(L{nli + 1})에 {typeInfo(aboveType(n.type)).label} 만들기
        </button>
      )}
      <div className="row">
        <button className="btn" id="pImpact" onClick={() => set({ impact: n.id })}>
          영향 분석
        </button>
        <button className="btn danger" id="pDel" onClick={() => apply((d) => C.deleteNode(d, n.id))}>
          삭제
        </button>
      </div>
    </section>
  );
}

function EdgeSection({ id }: { id: string }) {
  const doc = useEditor((s) => s.doc);
  const apply = useEditor((s) => s.apply);
  const e = doc.edges.find((x) => x.id === id)!;
  return (
    <section>
      <h3>선택 연결</h3>
      <div className="meta" style={{ marginBottom: 8 }}>
        {nodeById(doc, e.from)?.name} → {nodeById(doc, e.to)?.name}
      </div>
      <label className="fld">
        <span>종류</span>
        <select id="pEdgeKind" value={e.kind} onChange={(ev) => apply((d) => C.updateEdge(d, e.id, { kind: ev.target.value as EdgeKind }))}>
          {Object.entries(EDGE_KINDS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <label className="fld">
        <span>라벨</span>
        <input value={e.label ?? ""} placeholder="예: 10G 업링크" onChange={(ev) => apply((d) => C.updateEdge(d, e.id, { label: ev.target.value || undefined }), `edge-label:${e.id}`)} />
      </label>
      <div className="row">
        <button className="btn danger" onClick={() => apply((d) => C.deleteEdge(d, e.id))}>
          연결 삭제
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
  const btn = (id: string, label: string, title: string, on: () => void, disabled = false) => (
    <button className="btn" id={id} title={title} disabled={disabled} onClick={on}>
      {label}
    </button>
  );
  return (
    <section id="pMulti">
      <h3>{ids.length}개 선택</h3>
      <div className="tags">
        {ids.map((id) => (
          <span className="tag" key={id} title="이것만 고르기" onClick={() => selectNodes([id])}>
            {nodeById(doc, id)?.name}
          </span>
        ))}
      </div>
      <div className="sub">정렬</div>
      <div className="row">
        {btn("alL", "⇤ 왼쪽", "왼쪽 가장자리에 맞추기", () => align("left"))}
        {btn("alH", "↔ 가운데", "가로 가운데에 맞추기", () => align("hcenter"))}
        {btn("alR", "오른쪽 ⇥", "오른쪽 가장자리에 맞추기", () => align("right"))}
      </div>
      <div className="row">
        {btn("alT", "⤒ 위", "위 가장자리에 맞추기", () => align("top"))}
        {btn("alV", "↕ 가운데", "세로 가운데에 맞추기", () => align("vcenter"))}
        {btn("alB", "아래 ⤓", "아래 가장자리에 맞추기", () => align("bottom"))}
      </div>
      <div className="row">
        {btn("dsX", "가로 고르게", "가로 간격을 고르게(3개 이상)", () => distribute("x"), ids.length < 3)}
        {btn("dsY", "세로 고르게", "세로 간격을 고르게(3개 이상)", () => distribute("y"), ids.length < 3)}
      </div>
      <div className="row">
        {btn("mCopy", "복사", "Ctrl+C", () => copySelection())}
        {btn("mDup", "복제", "Ctrl+D", () => duplicate())}
        <button className="btn danger" id="mDel" title="Del" onClick={() => deleteSelection()}>
          삭제
        </button>
      </div>
      <p className="meta" style={{ margin: "8px 0 0" }}>
        Ctrl+클릭으로 넣고 빼기 · Shift+빈 곳 끌기로 사각형 고르기 · 방향키로 조금씩 옮기기
      </p>
    </section>
  );
}

function ImpactSection() {
  const doc = useEditor((s) => s.doc);
  const src = useEditor((s) => s.impact);
  const set = useEditor((s) => s.set);
  const impact = useMemo(() => (src ? impactOf(doc, src) : null), [doc, src]);
  if (!src || !impact) return null;
  return (
    <section className="impact">
      <h3>영향 분석 · {nodeById(doc, src)?.name}</h3>
      <div className="meta">
        이 요소가 멈추면 <b>{impact.size - 1}개</b> 요소가 함께 영향을 받습니다.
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
      <div className="row">
        <button className="btn" id="pImpClear" onClick={() => set({ impact: null })}>
          해제
        </button>
        <button className="btn" onClick={() => set({ mode: "explode" })}>
          분해도로 보기
        </button>
      </div>
    </section>
  );
}

export function Panel() {
  const sel = useEditor((s) => s.sel);
  const doc = useEditor((s) => s.doc);
  const many = useEditor((s) => s.multi.length > 0 && s.sel?.type === "node");
  const node = !many && sel?.type === "node" && nodeById(doc, sel.id);
  const edge = sel?.type === "edge" && doc.edges.some((e) => e.id === sel.id);
  return (
    <aside id="panel">
      <LayerSection />
      {node && <NodeSection key={sel!.id} id={sel!.id} />}
      {many && <MultiSection />}
      {edge && <EdgeSection key={sel!.id} id={sel!.id} />}
      <ImpactSection />
      {!sel && (
        <section>
          <h3>단축키</h3>
          <ul className="keys">
            <li>
              <kbd>V</kbd> 선택 · <kbd>C</kbd> 연결선
            </li>
            <li>
              <kbd>PgUp</kbd>/<kbd>PgDn</kbd> 위·아래 레이어
            </li>
            <li>
              <kbd>E</kbd> 편집 ↔ 분해도
            </li>
            <li>
              <kbd>Space</kbd> 시나리오 재생/정지
            </li>
            <li>
              <kbd>Ctrl+Z</kbd>/<kbd>Ctrl+Y</kbd> 되돌리기·다시
            </li>
            <li>
              <kbd>Del</kbd> 선택 삭제 · <kbd>Esc</kbd> 해제
            </li>
            <li>
              <kbd>Ctrl</kbd>+클릭·<kbd>Shift</kbd>+끌기 여러 개 · <kbd>Ctrl+A</kbd> 모두
            </li>
            <li>
              <kbd>Ctrl+C</kbd>/<kbd>V</kbd>/<kbd>D</kbd> 복사·붙이기·복제 · 방향키 이동
            </li>
          </ul>
          <p className="meta" style={{ margin: "10px 0 0" }}>
            예: <b>UPS-1</b>을 선택하고 <b>영향 분석</b>을 눌러 보세요.
          </p>
        </section>
      )}
    </aside>
  );
}
