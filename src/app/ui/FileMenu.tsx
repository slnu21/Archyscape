import { useEffect, useRef, useState } from "react";
import { baseName } from "../core/filename";
import { newDocument, openFile, openRecent, saveFile } from "./fileActions";
import { DICTS, getLang, LANGS, tr } from "../i18n";
import { chooseLanguage, useSession } from "./session";
import { importCsv } from "./ImportModal";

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
    // Esc 는 메뉴만 닫는다(캔버스 선택 해제까지 가지 않게 먼저 잡는다)
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setOpen(false);
    };
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", esc, true);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", esc, true);
    };
  }, [open]);
  const run = (fn: () => unknown) => () => {
    setOpen(false);
    fn();
  };
  const t = tr().file;
  return (
    <div className="filemenu" ref={ref}>
      <button className="btn" id="bFile" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        {t.menu}
      </button>
      {open && (
        <div className="dropdown" role="menu">
          <button id="mNew" onClick={run(() => newDocument(false))}>
            {t.new} <kbd>Ctrl+N</kbd>
          </button>
          <button id="mSample" onClick={run(() => newDocument(true))}>
            {t.sample}
          </button>
          <button id="mOpen" onClick={run(openFile)}>
            {t.open} <kbd>Ctrl+O</kbd>
          </button>
          <button id="mImport" onClick={run(() => void importCsv())}>
            {t.importCsv}
          </button>
          <hr />
          <button id="mSaveDoc" onClick={run(() => saveFile(false))}>
            {t.save} <kbd>Ctrl+S</kbd>
          </button>
          <button id="mSaveAs" onClick={run(() => saveFile(true))}>
            {t.saveAs} <kbd>Ctrl+Shift+S</kbd>
          </button>
          {recent.length > 0 && (
            <>
              <hr />
              <div className="dsub">{t.recent}</div>
              <div id="mRecent">
                {recent.map((p) => (
                  <button key={p} className="recent" data-path={p} title={p} aria-label={p} onClick={run(() => openRecent(p))}>
                    <span className="rname">{baseName(p)}</span>
                    <span className="rdir">{p.slice(0, Math.max(0, p.length - baseName(p).length - 1))}</span>
                  </button>
                ))}
              </div>
            </>
          )}
          <hr />
          <div className="dsub">{t.language}</div>
          <div className="langs" id="mLang">
            {LANGS.map((l) => (
              <button key={l} data-lang={l} className={l === getLang() ? "on" : ""} onClick={run(() => chooseLanguage(l))}>
                {DICTS[l].langName}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
