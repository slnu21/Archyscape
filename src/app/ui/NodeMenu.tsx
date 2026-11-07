import { useEffect, useRef } from "react";
import { endpointLabel, endpointsOf } from "../core/endpoints";
import { nodeById } from "../core/query";
import { tr } from "../i18n";
import { useEditor } from "../store/editor";
import { connect, copyTarget } from "./connect";
import { refName } from "../core/ref";
import { openRef, pickRef } from "./tabs";
import { createDetail, extractToDetail } from "./detail";
import { canExtract } from "../core/extract";

/** 요소 우클릭 메뉴 — 접속 열기·주소 복사·접속 추가·영향 분석 */
export function NodeMenu({ id, x, y, onClose }: { id: string; x: number; y: number; onClose: () => void }) {
  const doc = useEditor((s) => s.doc);
  const n = nodeById(doc, id);
  // 리스너는 한 번만 — Esc 가 선택을 풀며 다시 그리는 사이에 떼였다 붙으면 그 Esc 를 놓친다
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const close = (e: Event) => {
      if (!(e.target as Element).closest?.("#nodeMenu")) closeRef.current();
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && closeRef.current();
    const blur = () => closeRef.current();
    window.addEventListener("pointerdown", close, true);
    window.addEventListener("keydown", esc, true);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("pointerdown", close, true);
      window.removeEventListener("keydown", esc, true);
      window.removeEventListener("blur", blur);
    };
  }, []);
  if (!n) return null;
  const t = tr().endpoints;
  const eps = endpointsOf(n);
  const run = (f: () => unknown) => () => {
    onClose();
    f();
  };
  return (
    // 포털이라도 React 이벤트는 캔버스(svg)로 올라간다 — 거기서 끌기·붙잡기가 시작되지 않게 막는다
    <div
      id="nodeMenu"
      className="dropdown ctxmenu"
      role="menu"
      style={{ left: x, top: y }}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerMove={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onContextMenu={(e) => (e.preventDefault(), e.stopPropagation())}
    >
      <div className="dsub">{n.name}</div>
      {eps.map((e, i) => (
        <div key={i} className="ctxrow">
          <button className="ep-open" data-i={i} onClick={run(() => void connect(e))}>
            {endpointLabel(e)}
          </button>
          <button className="ep-copy" title={t.copy} aria-label={t.copy} onClick={run(() => void copyTarget(e))}>
            ⧉
          </button>
        </div>
      ))}
      {!eps.length && <div className="meta ctxnone">{t.none}</div>}
      <hr />
      {n.ref ? (
        <button id="ctxOpenRef" onClick={run(() => void openRef(id))}>
          {tr().ref.menuOpen(refName(n.ref))}
        </button>
      ) : (
        <>
          <button id="ctxNewRef" onClick={run(() => void createDetail(id))}>
            {tr().ref.create}
          </button>
          <button id="ctxPickRef" onClick={run(() => void pickRef(id))}>
            {tr().ref.menuPick}
          </button>
          {canExtract(doc, id) && (
            <button id="ctxExtract" title={tr().ref.extractTip} onClick={run(() => void extractToDetail(id))}>
              {tr().ref.extract}
            </button>
          )}
        </>
      )}
      <button
        id="ctxAddEp"
        onClick={run(() => {
          useEditor.getState().select({ type: "node", id });
          setTimeout(() => document.getElementById("pEpAdd")?.click(), 30);
        })}
      >
        {t.menuAdd}
      </button>
      <button id="ctxImpact" onClick={run(() => useEditor.getState().set({ impact: id, sel: { type: "node", id } }))}>
        {tr().panel.impact}
      </button>
    </div>
  );
}