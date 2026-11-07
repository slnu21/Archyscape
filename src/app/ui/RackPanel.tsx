import { useState } from "react";
import { nodeById } from "../core/query";
import { autoPlace, defaultSize, isFree, lowestFree, MAX_RACK_UNITS, rackDevices, rackOf, rackProblems, rackUnits, setRackUnits, setU, uLabel } from "../core/rack";
import { tr } from "../i18n";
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
  const t = tr().rack;

  return (
    <div className="rack" id="pRack">
      <div className="sub">{t.title}</div>
      <label className="fld">
        <span>{tr().common.height}</span>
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
        {t.meta(units, used, devices.length, unplaced.length)}
      </div>
      {problems.length > 0 && (
        <div className="driftnote" id="pRackProblems">
          {problems.map((p, i) => (
            <div key={i}>
              {nodeById(doc, p.id)?.name}: {p.kind === "out" ? t.out : t.overlap(nodeById(doc, p.with)?.name ?? "")}
            </div>
          ))}
        </div>
      )}
      <div className="elev" style={{ height: units * ROW + 2 }} title={t.elevTip}>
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
            title={t.devTip(d.name, uLabel(d.u!))}
            onClick={() => select({ type: "node", id: d.id })}
          >
            {d.u!.size * ROW >= 14 ? d.name : ""}
          </button>
        ))}
      </div>
      {unplaced.length > 0 && (
        <button className="btn wide" id="rackAuto" title={t.autoTip} aria-label={t.autoTip} onClick={() => apply((d) => autoPlace(d, id))}>
          {t.auto(unplaced.length)}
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
  const t = tr().rack;
  const put = (pos: number, sz: number) => {
    if (!isFree(doc, rack.id, pos, sz, id)) {
      setMsg(t.notFree(uLabel({ pos, size: sz }), rackUnits(rack)));
      return;
    }
    setMsg("");
    apply((d) => setU(d, id, { pos, size: sz }), `u:${id}`);
  };
  return (
    <div className="ufield" id="pU">
      <div className="sub">
        {t.position(rack.name)} {n.u ? <b>{uLabel(n.u)}</b> : <span className="meta">{t.unset}</span>}
      </div>
      <div className="row">
        <label className="fld">
          <span>{t.start}</span>
          <input id="pUPos" type="number" min={1} max={rackUnits(rack)} value={n.u?.pos ?? ""} placeholder="U" onChange={(e) => e.target.value && put(Number(e.target.value), size)} />
        </label>
        <label className="fld">
          <span>{tr().common.height}</span>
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
              if (pos === null) setMsg(t.noRoom(size));
              else put(pos, size);
            }}
          >
            {t.fill}
          </button>
        )}
        {n.u && (
          <button className="btn" id="pUClear" onClick={() => apply((d) => setU(d, id, null))}>
            {t.clearU}
          </button>
        )}
      </div>
    </div>
  );
}
