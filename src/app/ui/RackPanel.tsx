import { useState } from "react";
import { nodeById } from "../core/query";
import { autoPlace, defaultSize, isFree, lowestFree, MAX_RACK_UNITS, rackDevices, rackOf, rackProblems, rackUnits, setRackUnits, setU, uLabel } from "../core/rack";
import { useEditor } from "../store/editor";

const ROW = 7; // 랙 정면도 1U 높이(px) — styles.css .elev 줄무늬와 맞춘다

/** 랙을 골랐을 때 — 정면도(아래가 U1)·높이·자동 배치·문제 */
export function RackSection({ id }: { id: string }) {
  const doc = useEditor((s) => s.doc);
  const apply = useEditor((s) => s.apply);
  const select = useEditor((s) => s.select);
  const rack = nodeById(doc, id)!;
  const units = rackUnits(rack);
  const devices = rackDevices(doc, id);
  const placed = devices.filter((d) => d.u);
  const unplaced = devices.filter((d) => !d.u);
  const problems = rackProblems(doc, id);
  const bad = new Set(problems.map((p) => p.id));
  const used = placed.reduce((s, d) => s + d.u!.size, 0);

  return (
    <div className="rack" id="pRack">
      <div className="sub">랙 U 배치</div>
      <label className="fld">
        <span>높이</span>
        <input
          id="pRackUnits"
          type="number"
          min={1}
          max={MAX_RACK_UNITS}
          value={units}
          onChange={(e) => apply((d) => setRackUnits(d, id, Number(e.target.value)), `rack-units:${id}`)}
        />
      </label>
      <div className="meta">
        {units}U 중 {used}U 사용 · 장비 {devices.length}개{unplaced.length ? ` · 자리 없음 ${unplaced.length}` : ""}
      </div>
      {problems.length > 0 && (
        <div className="driftnote" id="pRackProblems">
          {problems.map((p, i) => (
            <div key={i}>
              {nodeById(doc, p.id)?.name}: {p.kind === "out" ? "랙 높이를 벗어남" : `${nodeById(doc, p.with)?.name}와 겹침`}
            </div>
          ))}
        </div>
      )}
      <div className="elev" style={{ height: units * ROW + 2 }} title="랙 정면 — 아래가 U1">
        {[...Array(units)].map((_, i) =>
          (i + 1) % 5 === 0 || i === 0 ? (
            <span key={i} className="utick" style={{ bottom: i * ROW }}>
              {i + 1}
            </span>
          ) : null,
        )}
        {placed.map((d) => (
          <button
            key={d.id}
            className={`udev ${bad.has(d.id) ? "bad" : ""}`}
            data-dev={d.id}
            style={{ bottom: (d.u!.pos - 1) * ROW + 1, height: d.u!.size * ROW - 2 }}
            title={`${d.name} · ${uLabel(d.u!)} — 눌러서 고르기`}
            onClick={() => select({ type: "node", id: d.id })}
          >
            {d.u!.size * ROW >= 14 ? d.name : ""}
          </button>
        ))}
      </div>
      {unplaced.length > 0 && (
        <button className="btn wide" id="rackAuto" title="자리 없는 장비를 아래부터 빈 칸에 쌓습니다(종류별 기본 높이)" onClick={() => apply((d) => autoPlace(d, id))}>
          자리 없는 장비 {unplaced.length}개 자동 배치
        </button>
      )}
    </div>
  );
}

/** 랙 안 장비를 골랐을 때 — 시작 U·높이 */
export function UField({ id }: { id: string }) {
  const doc = useEditor((s) => s.doc);
  const apply = useEditor((s) => s.apply);
  const n = nodeById(doc, id)!;
  const rack = rackOf(doc, id)!;
  const [msg, setMsg] = useState("");
  const size = n.u?.size ?? defaultSize(n.type);
  const put = (pos: number, sz: number) => {
    if (!isFree(doc, rack.id, pos, sz, id)) {
      setMsg(`U${pos}${sz > 1 ? `–${pos + sz - 1}` : ""} 은(는) 비어 있지 않거나 랙(${rackUnits(rack)}U)을 벗어나요`);
      return;
    }
    setMsg("");
    apply((d) => setU(d, id, { pos, size: sz }), `u:${id}`);
  };
  return (
    <div className="ufield" id="pU">
      <div className="sub">
        {rack.name} 안 위치 {n.u ? <b>{uLabel(n.u)}</b> : <span className="meta">— 정하지 않음</span>}
      </div>
      <div className="row">
        <label className="fld">
          <span>시작</span>
          <input id="pUPos" type="number" min={1} max={rackUnits(rack)} value={n.u?.pos ?? ""} placeholder="U" onChange={(e) => e.target.value && put(Number(e.target.value), size)} />
        </label>
        <label className="fld">
          <span>높이</span>
          <input id="pUSize" type="number" min={1} max={rackUnits(rack)} value={size} onChange={(e) => n.u && e.target.value && put(n.u.pos, Number(e.target.value))} />
        </label>
      </div>
      {msg && <div className="umsg" id="pUMsg">{msg}</div>}
      <div className="row">
        {!n.u && (
          <button
            className="btn"
            id="pUAuto"
            onClick={() => {
              const pos = lowestFree(doc, rack.id, size, id);
              if (pos === null) setMsg(`${size}U 빈자리가 없어요`);
              else put(pos, size);
            }}
          >
            빈자리에 넣기
          </button>
        )}
        {n.u && (
          <button className="btn" id="pUClear" onClick={() => apply((d) => setU(d, id, null))}>
            U 위치 빼기
          </button>
        )}
      </div>
    </div>
  );
}
