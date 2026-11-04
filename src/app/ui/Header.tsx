import * as C from "../core/commands";
import { isDirty, useEditor } from "../store/editor";
import { Logo } from "./icons";

export function Header({ onExport, fileMenu }: { onExport: () => void; fileMenu?: React.ReactNode }) {
  const title = useEditor((s) => s.doc.title);
  const mode = useEditor((s) => s.mode);
  const dirty = useEditor(isDirty);
  const filePath = useEditor((s) => s.filePath);
  const canUndo = useEditor((s) => s.history.past.length > 0);
  const canRedo = useEditor((s) => s.history.future.length > 0);
  const st = useEditor.getState;
  const fileName = filePath ? filePath.split(/[\\/]/).pop() : "저장 안 됨";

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
          aria-label="문서 제목"
          onChange={(e) => st().apply((d) => C.setTitle(d, e.target.value), "title")}
        />
        <span className="fname" title={filePath ?? ""}>
          {fileName}
          {dirty && <b className="dirty" title="저장하지 않은 변경"> ●</b>}
        </span>
      </div>
      <div className="spacer" />
      <div className="seg">
        <button id="bUndo" disabled={!canUndo} onClick={() => st().undo()} title="되돌리기 (Ctrl+Z)">
          ↶
        </button>
        <button id="bRedo" disabled={!canRedo} onClick={() => st().redo()} title="다시 실행 (Ctrl+Y)">
          ↷
        </button>
      </div>
      <div className="seg" id="modeSeg">
        <button className={mode === "edit" ? "on" : ""} data-mode="edit" onClick={() => st().set({ mode: "edit" })}>
          편집
        </button>
        <button className={mode === "explode" ? "on" : ""} data-mode="explode" onClick={() => st().set({ mode: "explode" })}>
          분해도
        </button>
      </div>
      <button className="btn primary" id="bExport" onClick={onExport}>
        내보내기
      </button>
    </header>
  );
}
