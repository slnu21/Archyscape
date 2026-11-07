import { useEffect, useMemo } from "react";
import { create } from "zustand";
import { LAYER_KINDS } from "../core/catalog";
import { applyImport, parseCsv, planImport } from "../core/csvImport";
import { baseName } from "../core/filename";
import { layerKindLabel, tr, typeLabel } from "../i18n";
import { pickTableFile } from "../platform/docio";
import { useEditor } from "../store/editor";
import { fitToStage } from "./Canvas";
import { goTo } from "./FindBox";
import { showToast } from "./Toast";

const useImport = create<{ file: string | null; table: string[][] }>(() => ({ file: null, table: [] }));

/** 파일 ▾ → CSV 가져오기 — 파일을 고르면 미리 보기 창 */
export async function importCsv() {
  try {
    const f = await pickTableFile();
    if (!f) return;
    useImport.setState({ file: baseName(f.name), table: parseCsv(f.text) });
  } catch (e) {
    showToast(tr().imp.readFail(String(e)), true);
  }
}

/** 시험·붙여 넣기용 — 글자로 바로 미리 보기 */
export const previewCsv = (name: string, text: string) => useImport.setState({ file: name, table: parseCsv(text) });

const SHOW = 200;

// 통합 테스트·에이전트: 대화상자 없이 글자로 미리 보기
(window as unknown as { __archyscapeImport?: typeof previewCsv }).__archyscapeImport = previewCsv;

export function ImportModal() {
  const { file, table } = useImport();
  const doc = useEditor((s) => s.doc);
  const plan = useMemo(() => (file ? planImport(doc, table) : null), [file, table, doc]);
  const close = () => useImport.setState({ file: null, table: [] });
  useEffect(() => {
    if (!file) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [file]);
  if (!file || !plan) return null;
  const t = tr().imp;
  const n = plan.added + plan.updated;
  const layerName = (l: string) => (l.startsWith("new:") ? layerKindLabel(l.slice(4)) : doc.layers.find((L) => L.id === l)?.name ?? l);

  const run = () => {
    let res: ReturnType<typeof applyImport> | null = null;
    useEditor.getState().apply((d) => {
      res = applyImport(d, planImport(d, table));
      return res.doc;
    });
    close();
    const r = res as ReturnType<typeof applyImport> | null;
    if (!r) return;
    showToast(t.done(r.ids.length, r.updated.length));
    // 새로 넣은 것이 보이게 — 첫 요소의 레이어로 가서 전체 맞춤
    const first = r.ids[0] ?? r.updated[0];
    if (first) {
      goTo(first);
      requestAnimationFrame(() => requestAnimationFrame(() => fitToStage(document.getElementById("cv"))));
    }
  };

  return (
    <div id="modal" onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="mbox imp" role="dialog" aria-label={t.title(file)}>
        <div className="mhead">
          <b>{t.title(file)}</b>
          <button className="x" onClick={close} aria-label={t.cancel}>
            ✕
          </button>
        </div>
        <div className="impsum" id="impSum">
          <b>{t.summary(plan.added, plan.updated, plan.skipped)}</b>
          {plan.newLayers.length > 0 && <span>{t.newLayers(plan.newLayers.map((k) => layerKindLabel(k) || LAYER_KINDS[k]).join(", "))}</span>}
        </div>
        <div className="impcols">
          {t.columns}:{" "}
          {plan.columns.map((c, i) => (
            <span key={i} className={`chip ${c.role === "attr" ? "attr" : ""}`}>
              {c.header} → {t.roles[c.role]}
            </span>
          ))}
        </div>
        <div className="imptable">
          <table>
            <thead>
              <tr>
                {t.head.map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {plan.rows.slice(0, SHOW).map((r) => (
                <tr key={r.line} className={r.action} data-line={r.line}>
                  <td>{r.line}</td>
                  <td>{r.name}</td>
                  <td>{r.type ? typeLabel(r.type) : ""}</td>
                  <td>{r.layer ? layerName(r.layer) : ""}</td>
                  <td>{t.action[r.action]}</td>
                  <td>{r.issues.map((i) => t.issues[i]).join(" · ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {plan.rows.length > SHOW && <div className="meta">{t.more(plan.rows.length - SHOW)}</div>}
        </div>
        <p className="meta">{t.help}</p>
        <div className="mfoot">
          <button
            className="btn"
            id="impTemplate"
            onClick={() =>
              void navigator.clipboard.writeText(t.template).then(
                () => showToast(t.copied),
                () => {},
              )
            }
          >
            {t.copyTemplate}
          </button>
          <span style={{ flex: 1 }} />
          <button className="btn" onClick={close}>
            {t.cancel}
          </button>
          <button className="btn primary" id="impRun" disabled={!n} onClick={run}>
            {n ? t.run(n) : t.empty}
          </button>
        </div>
      </div>
    </div>
  );
}
