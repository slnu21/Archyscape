import { useEffect, useRef, useState } from "react";
import * as C from "../core/commands";
import { nodeById } from "../core/query";
import { resolveStep } from "../core/scenario";
import { tr } from "../i18n";
import { useEditor } from "../store/editor";
import { playStep, resetPlayback, stepBy, togglePlay } from "./playback";
import { Hint } from "./Hint";
import { startRecord, stopRecord, useRecord } from "./record";
import { chooseFold, choosePlaySpeed, useSession } from "./session";
import { nextSpeed, speedLabel } from "../core/speed";

/** 시나리오 타임라인 — 고르기·재생·● 기록·단계 편집 */
export function Timeline() {
  const doc = useEditor((s) => s.doc);
  const scenarioId = useEditor((s) => s.scenario);
  const step = useEditor((s) => s.step);
  const playing = useEditor((s) => s.playing);
  const apply = useEditor((s) => s.apply);
  const set = useEditor((s) => s.set);
  const recSc = useRecord((s) => s.scenario);
  const recLast = useRecord((s) => s.last);
  const [renaming, setRenaming] = useState(false);
  /** 끄는 중인 단계와 놓일 자리(그 칩 — 왼쪽에서 끌면 뒤에, 오른쪽에서 끌면 앞에) */
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dropAt, setDropAt] = useState<number | null>(null);
  const chipsRef = useRef<HTMLDivElement>(null);
  const folded = useSession((s) => s.tlFolded);
  const speed = useSession((s) => s.playSpeed);
  const sc = doc.scenarios.find((s) => s.id === scenarioId) ?? null;
  const cur = sc?.steps[step];
  const t = tr().timeline;

  useEffect(() => {
    chipsRef.current?.querySelector(".chip.on")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [step]);

  const rec = !!sc && recSc === sc.id;

  /** 새 시나리오는 바로 기록 — 요소를 차례로 누르면 된다 */
  const newScenario = () => {
    let id = "";
    apply((d) => {
      const r = C.addScenario(d);
      id = r.id;
      return r.doc;
    });
    set({ scenario: id, step: -1, playing: false, pulse: null, sel: null });
    if (folded) void chooseFold("tlFolded", false);
    startRecord();
  };

  /** 단계 순서 바꾸기 — 고른 단계가 새 자리를 따라간다 */
  const move = (from: number, to: number) => {
    if (!sc || from === to) return;
    apply((d) => C.moveStep(d, sc.id, from, to));
    set({ playing: false, step: to });
  };

  const name = (id: string) => nodeById(doc, id)?.name ?? tr().common.deleted;
  /** 칩 글자 — 이름이 길면 줄인다 */
  const short = (id: string) => {
    const s = name(id);
    return s.length > 12 ? `${s.slice(0, 11)}…` : s;
  };
  const recNote = rec ? (recLast ? t.recNext(name(recLast)) : t.recStart) : null;

  // 시나리오가 하나도 없으면 작은 단추 하나 — 캔버스를 가리지 않게
  if (!doc.scenarios.length)
    return (
      <div id="tl" className="mini">
        <button id="bNewSc" title={`${t.new} — ${t.empty}`} aria-label={t.new} onClick={newScenario}>
          {t.newShort}
        </button>
      </div>
    );

  return (
    <div id="tl" className={folded ? "folded" : ""}>
      <div className="tlh">
        {folded ? null : renaming && sc ? (
          <input
            id="scName"
            autoFocus
            value={sc.name}
            onChange={(e) => apply((d) => C.updateScenario(d, sc.id, { name: e.target.value }), `sc-name:${sc.id}`)}
            onBlur={() => setRenaming(false)}
            onKeyDown={(e) => e.key === "Enter" && setRenaming(false)}
          />
        ) : (
          <select
            id="scSel"
            value={scenarioId ?? ""}
            onChange={(e) => {
              set({ scenario: e.target.value || null });
              resetPlayback();
            }}
          >
            {!doc.scenarios.length && <option value="">{t.none}</option>}
            {doc.scenarios.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        )}
        {!folded && (
          <button id="bNewSc" title={t.new} aria-label={t.new} onClick={newScenario}>
            ＋
          </button>
        )}
        {sc && (
          <button
            id="bRec"
            className={rec ? "rec on" : "rec"}
            title={rec ? t.recStopTip : t.recTip}
            aria-label={rec ? t.recStopTip : t.recTip}
            aria-pressed={rec}
            onClick={() => (rec ? stopRecord() : startRecord())}
          >
            {rec ? t.recStop : t.rec}
          </button>
        )}
        {sc && !folded && (
          <>
            <button id="bRenameSc" title={t.rename} aria-label={t.rename} onClick={() => setRenaming(true)}>
              ✎
            </button>
            <button
              id="bDelSc"
              title={t.delete}
              onClick={() => {
                apply((d) => C.deleteScenario(d, sc.id));
                resetPlayback();
              }}
            >
              🗑
            </button>
          </>
        )}
        <button id="bPrev" title={t.prev} aria-label={t.prev} disabled={!sc?.steps.length} onClick={() => stepBy(-1)}>
          ⏮
        </button>
        <button id="bPlay" className="play" disabled={!sc?.steps.length} onClick={togglePlay} title={t.playTip} aria-label={t.playTip}>
          {playing ? t.stop : t.play}
        </button>
        <button id="bNext" title={t.next} aria-label={t.next} disabled={!sc?.steps.length} onClick={() => stepBy(1)}>
          ⏭
        </button>
        {sc && (
          <button id="bSpeed" className="speed" title={t.speedTip} aria-label={`${t.speedTip} ${speedLabel(speed)}`} onClick={() => void choosePlaySpeed(nextSpeed(speed))}>
            {speedLabel(speed)}
          </button>
        )}
        {cur && !playing && !folded ? (
          <input
            id="stepLabel"
            value={cur.label}
            placeholder={t.stepPh(name(cur.from), name(cur.to))}
            onChange={(e) => apply((d) => C.updateStep(d, sc!.id, step, { label: e.target.value }), `step-label:${sc!.id}:${step}`)}
            style={{ flex: 1 }}
          />
        ) : (
          <span id="tlCap">{cur ? `${step + 1}/${sc!.steps.length} · ${cur.label || `${name(cur.from)} → ${name(cur.to)}`}${cur.also?.length ? ` · ∥${cur.also.length + 1}` : ""}` : sc ? (folded ? sc.name : t.steps(sc.steps.length)) : t.empty}</span>
        )}
        {sc && !folded && <Hint id="tlHelp" text={t.help} />}
        {sc && (
          <button id="bTlFold" title={folded ? t.unfold : t.fold} aria-label={folded ? t.unfold : t.fold} onClick={() => void chooseFold("tlFolded", !folded)}>
            {folded ? "▴" : "▾"}
          </button>
        )}
      </div>
      {sc && !folded && (
        <>
          <div id="chips" ref={chipsRef}>
            {sc.steps.map((st, i) => {
              const bad = resolveStep(doc, st).kind === "invalid";
              return (
                <span
                  key={i}
                  className={`chip ${i === step ? "on" : i < step ? "done" : ""} ${bad ? "bad" : ""} ${dropAt === i && dragFrom !== null && dragFrom !== i ? (dragFrom < i ? "dropafter" : "dropbefore") : ""}`}
                  data-step={i}
                  title={st.label ? `${st.label} · ${t.dragTip}` : t.dragTip}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData("text/x-archyscape-step", String(i));
                    e.dataTransfer.effectAllowed = "move";
                    setDragFrom(i);
                  }}
                  onDragOver={(e) => {
                    if (dragFrom === null) return;
                    e.preventDefault();
                    setDropAt(i);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const from = Number(e.dataTransfer.getData("text/x-archyscape-step"));
                    if (Number.isInteger(from)) move(from, i);
                    setDragFrom(null);
                    setDropAt(null);
                  }}
                  onDragEnd={() => {
                    setDragFrom(null);
                    setDropAt(null);
                  }}
                  onClick={() => {
                    set({ playing: false });
                    playStep(i);
                  }}
                >
                  {i === step && !playing && (
                    <button
                      className="cx mv"
                      id="bStepEarlier"
                      title={t.earlier}
                      disabled={i <= 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        move(i, i - 1);
                      }}
                    >
                      ‹
                    </button>
                  )}
                  {i + 1}.
                  {/* 갈래 수는 이름 앞에 — 칩이 좁아 끝이 잘려도 보이게. ⑂(U+2442)는 맑은 고딕에 없어 ψ 처럼 보였다 → ∥ */}
                  {st.also?.length ? (
                    <b className="fork" title={t.forkTip}>
                      ∥{st.also.length + 1}
                    </b>
                  ) : null}{" "}
                  {short(st.from)} → {short(st.to)}
                  {i === step && !playing && (
                    <button
                      className="cx mv"
                      id="bStepLater"
                      title={t.later}
                      disabled={i >= sc.steps.length - 1}
                      onClick={(e) => {
                        e.stopPropagation();
                        move(i, i + 1);
                      }}
                    >
                      ›
                    </button>
                  )}
                  <button
                    className="cx"
                    title={t.removeStep}
                    onClick={(e) => {
                      e.stopPropagation();
                      apply((d) => C.removeStep(d, sc.id, i));
                      resetPlayback();
                    }}
                  >
                    ✕
                  </button>
                </span>
              );
            })}
          </div>
          {cur?.also?.length && !playing ? (
            <div className="tlbranches" id="tlBranches">
              <span title={t.forkTip}>∥ {t.branches}</span>
              {cur.also.map((b, bi) => (
                <span className="br" key={`${b.from}>${b.to}`}>
                  {short(b.from)} → {short(b.to)}
                  <button
                    title={t.removeBranch}
                    aria-label={t.removeBranch}
                    onClick={() => apply((d) => C.removeBranch(d, sc.id, step, bi))}
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>
          ) : null}
          {rec ? (
            <div className="tlempty recnote" id="tlRec">
              {recNote}
            </div>
          ) : (
            !sc.steps.length && <div className="tlempty">{t.howTo}</div>
          )}
        </>
      )}
    </div>
  );
}
