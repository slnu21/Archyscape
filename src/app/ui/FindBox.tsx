import { useEffect, useMemo, useRef, useState } from "react";
import { create } from "zustand";
import { centerOn, findNodes, type FindHit } from "../core/find";
import { layerIndex } from "../core/query";
import { tr, typeLabel } from "../i18n";
import { useEditor } from "../store/editor";

const useFind = create<{ open: boolean; seq: number }>(() => ({ open: false, seq: 0 }));

/** Ctrl+F — 열려 있으면 글자를 다시 고른다 */
export const openFind = () => useFind.setState((s) => ({ open: true, seq: s.seq + 1 }));

/** 요소로 가기 — 그 레이어(편집 화면)로 바꾸고 골라서 화면 가운데에 */
export function goTo(id: string) {
  const st = useEditor.getState();
  const n = st.doc.nodes.find((m) => m.id === id);
  if (!n) return;
  st.set({ mode: "edit", layer: n.layer, sel: { type: "node", id }, pending: null, impact: null });
  // 레이어를 바꾼 다음 프레임에 캔버스 크기로 가운데 맞춤
  requestAnimationFrame(() => {
    const r = document.getElementById("cv")?.getBoundingClientRect();
    if (!r) return;
    const s = useEditor.getState();
    s.set({ view: centerOn(s.doc, id, s.view, { w: r.width, h: r.height }) });
  });
}

export function FindBox() {
  const { open, seq } = useFind();
  const doc = useEditor((s) => s.doc);
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const hits = useMemo(() => findNodes(doc, q, 12), [doc, q]);
  const t = tr().find;

  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    input.current?.select();
  }, [open, seq]);
  useEffect(() => setAt(0), [q]);

  if (!open) return null;
  const close = () => useFind.setState({ open: false });
  const go = (h: FindHit | undefined) => {
    if (!h) return;
    goTo(h.id);
    close();
  };
  return (
    <div id="find" role="search">
      <input
        ref={input}
        id="findQ"
        value={q}
        placeholder={t.ph}
        aria-label={t.ph}
        spellCheck={false}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            e.preventDefault();
            close();
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            setAt((i) => Math.min(hits.length - 1, i + 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setAt((i) => Math.max(0, i - 1));
          } else if (e.key === "Enter") {
            e.preventDefault();
            go(hits[at]);
          }
        }}
      />
      {q.trim() && (
        <ul id="findList">
          {hits.map((h, i) => (
            <li key={h.id}>
              <button className={i === at ? "on" : ""} data-id={h.id} onMouseEnter={() => setAt(i)} onClick={() => go(h)}>
                <em>L{layerIndex(doc, h.layer)}</em>
                <b>{h.name}</b>
                <span>{h.via ?? typeLabel(doc.nodes.find((n) => n.id === h.id)?.type ?? "")}</span>
              </button>
            </li>
          ))}
          {!hits.length && <li className="none">{t.none}</li>}
        </ul>
      )}
      <div className="fhint">{t.hint}</div>
    </div>
  );
}
