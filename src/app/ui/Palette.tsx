import { CATEGORIES, NODE_TYPES } from "../core/catalog";
import { useEditor } from "../store/editor";
import { Icon } from "./icons";

export function Palette() {
  const tool = useEditor((s) => s.tool);
  const set = useEditor((s) => s.set);
  return (
    <aside id="palette">
      <div className="tools">
        <button className={tool === "select" ? "on" : ""} onClick={() => set({ tool: "select", pending: null })} title="선택 (V)">
          <Icon name="cursor" size={15} /> 선택 <kbd>V</kbd>
        </button>
        <button className={tool === "connect" ? "on" : ""} onClick={() => set({ tool: "connect", pending: null })} title="연결선 (C)">
          <Icon name="link" size={15} /> 연결 <kbd>C</kbd>
        </button>
      </div>
      {CATEGORIES.map((c) => (
        <div key={c}>
          <div className="cat">{c}</div>
          <div className="items">
            {Object.entries(NODE_TYPES)
              .filter(([, t]) => t.cat === c)
              .map(([k, t]) => (
                <div key={k} className="item" draggable data-type={k} title={`${t.label} — 캔버스로 끌어다 놓기`} onDragStart={(e) => e.dataTransfer.setData("text/plain", k)}>
                  <Icon name={t.icon} size={22} />
                  {t.label}
                </div>
              ))}
          </div>
        </div>
      ))}
    </aside>
  );
}
