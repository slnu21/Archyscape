import * as C from "../core/commands";
import { tr } from "../i18n";
import { isDirty, useEditor } from "../store/editor";
import { Logo } from "./icons";
import { isWebPage } from "../platform/page";

export function Header({ onExport, fileMenu }: { onExport: () => void; fileMenu?: React.ReactNode }) {
  const title = useEditor((s) => s.doc.title);
  const mode = useEditor((s) => s.mode);
  const dirty = useEditor(isDirty);
  const filePath = useEditor((s) => s.filePath);
  const canUndo = useEditor((s) => s.history.past.length > 0);
  const canRedo = useEditor((s) => s.history.future.length > 0);
  const st = useEditor.getState;
  const t = tr().header;
  const fileName = filePath ? filePath.split(/[\\/]/).pop() : t.notSaved;

  return (
    <header>
      <div className="brand">
        <Logo />
        Archyscape
      </div>
      {fileMenu}
      <div className="doc">
        <input
          id="docTitle"
          className="title-input"
          value={title}
          aria-label={t.docTitle}
          onChange={(e) => st().apply((d) => C.setTitle(d, e.target.value), "title")}
        />
        <span className="fname" title={filePath ?? ""}>
          {fileName}
          {dirty && <b className="dirty" title={t.dirty}> ●</b>}
        </span>
      </div>
      <div className="spacer" />
      <div className="seg">
        <button id="bUndo" disabled={!canUndo} onClick={() => st().undo()} title={t.undo} aria-label={t.undo}>
          ↶
        </button>
        <button id="bRedo" disabled={!canRedo} onClick={() => st().redo()} title={t.redo} aria-label={t.redo}>
          ↷
        </button>
      </div>
      <div className="seg" id="modeSeg">
        <button className={mode === "edit" ? "on" : ""} data-mode="edit" onClick={() => st().set({ mode: "edit" })}>
          {t.edit}
        </button>
        <button className={mode === "explode" ? "on" : ""} data-mode="explode" onClick={() => st().set({ mode: "explode" })}>
          {t.explode}
        </button>
      </div>
      {isWebPage() && (
        <a className="btn" id="bAbout" href="#about">
          {t.about}
        </a>
      )}
      <button className="btn primary" id="bExport" onClick={onExport}>
        {t.export}
      </button>
    </header>
  );
}
