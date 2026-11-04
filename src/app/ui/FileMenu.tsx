import { useEffect, useRef, useState } from "react";
import { newDocument, openFile, saveFile } from "./fileActions";

/** 헤더의 파일 메뉴 — 새 문서·예제·열기·저장·다른 이름으로 */
export function FileMenu() {
  const [open, setOpen] = useState(false);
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
        </div>
      )}
    </div>
  );
}
