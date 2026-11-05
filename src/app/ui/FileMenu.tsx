import { useEffect, useRef, useState } from "react";
import { baseName } from "../core/filename";
import { newDocument, openFile, openRecent, saveFile } from "./fileActions";
import { useSession } from "./session";

/** 헤더의 파일 메뉴 — 새 문서·예제·열기·저장·다른 이름으로 */
export function FileMenu() {
  const [open, setOpen] = useState(false);
  const recent = useSession((s) => s.recent);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", close);
    return () => window.removeEventListener("pointerdown", close);
  }, [open]);
  const run = (fn: () => unknown) => () => {
    setOpen(false);
    fn();
  };
  return (
    <div className="filemenu" ref={ref}>
      <button className="btn" id="bFile" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        파일 ▾
      </button>
      {open && (
        <div className="dropdown" role="menu">
          <button id="mNew" onClick={run(() => newDocument(false))}>
            새 문서 <kbd>Ctrl+N</kbd>
          </button>
          <button id="mSample" onClick={run(() => newDocument(true))}>
            예제 문서 열기
          </button>
          <button id="mOpen" onClick={run(openFile)}>
            열기… <kbd>Ctrl+O</kbd>
          </button>
          <hr />
          <button id="mSaveDoc" onClick={run(() => saveFile(false))}>
            저장 <kbd>Ctrl+S</kbd>
          </button>
          <button id="mSaveAs" onClick={run(() => saveFile(true))}>
            다른 이름으로 저장… <kbd>Ctrl+Shift+S</kbd>
          </button>
          {recent.length > 0 && (
            <>
              <hr />
              <div className="dsub">최근 파일</div>
              <div id="mRecent">
                {recent.map((p) => (
                  <button key={p} className="recent" data-path={p} title={p} onClick={run(() => openRecent(p))}>
                    <span className="rname">{baseName(p)}</span>
                    <span className="rdir">{p.slice(0, Math.max(0, p.length - baseName(p).length - 1))}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
