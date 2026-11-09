import { useState } from "react";
import { CATEGORIES, NODE_TYPES } from "../core/catalog";
import { typeInfo } from "../core/catalog";
import { customTypes, nodeInfo } from "../core/custom";
import { libraryOnly } from "../core/library";
import { catLabel, tr, typeLabel } from "../i18n";
import { useEditor } from "../store/editor";
import { CustomTypeEditor } from "./CustomTypeEditor";
import { Icon } from "./icons";
import { CUSTOM_DRAG, LIB_DRAG, placeAtCenter } from "./place";
import { Hint } from "./Hint";
import { chooseLayout, dropFromLibrary, useSession } from "./session";

/** 클릭·Enter·Space 로도 넣는다(끌어 놓기를 못 쓰는 경우·키보드) — 화면 가운데 */
const pressable = (spec: string) => ({
  role: "button",
  tabIndex: 0,
  onClick: (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("button")) return; // ✎·✕ 단추
    placeAtCenter(spec);
  },
  onKeyDown: (e: React.KeyboardEvent) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    placeAtCenter(spec);
  },
});

export function Palette() {
  const tool = useEditor((s) => s.tool);
  const set = useEditor((s) => s.set);
  const doc = useEditor((s) => s.doc);
  /** 열린 편집기: undefined = 닫힘, null = 새로 만들기, 문자열 = 그 종류 고치기 */
  const [editing, setEditing] = useState<string | null | undefined>(undefined);
  const mine = customTypes(doc);
  const library = useSession((s) => s.library);
  const libOnly = libraryOnly(library, doc);
  const rail = useSession((s) => s.paletteRail);
  const t = tr().palette;
  return (
    <aside id="palette" className={rail ? "rail" : ""}>
      {/* 아이콘 막대로 접기 — 이름은 마우스를 올리면 보인다 */}
      <button id="palRail" className="palrail" title={rail ? t.expand : t.collapse} aria-label={rail ? t.expand : t.collapse} aria-pressed={rail} onClick={() => void chooseLayout({ paletteRail: !rail })}>
        {rail ? "»" : "«"}
      </button>
      <div className="tools">
        <button className={tool === "select" ? "on" : ""} onClick={() => set({ tool: "select", pending: null })} title={t.selectTip} aria-label={t.selectTip}>
          <Icon name="cursor" size={15} /> <span className="lbl">{t.select}</span> <kbd>V</kbd>
        </button>
        <button className={tool === "connect" ? "on" : ""} onClick={() => set({ tool: "connect", pending: null })} title={t.connectTip} aria-label={t.connectTip}>
          <Icon name="link" size={15} /> <span className="lbl">{t.connect}</span> <kbd>C</kbd>
        </button>
      </div>
      <div className="cat">
        <span className="lbl">{t.mine}</span>
        {!rail && <Hint id="mineHint" text={t.mineEmpty} />}
        <button className="catadd" id="ctNew" title={t.newCustomTip} aria-label={t.newCustomTip} onClick={() => setEditing(null)}>
          {rail ? "＋" : t.newCustom}
        </button>
      </div>
      {mine.length > 0 && (
        <div className="items" id="mine">
          {mine.map((c) => {
            const look = nodeInfo(doc, { type: c.base, custom: c.id });
            return (
              <div
                key={c.id}
                className="item mine"
                draggable
                data-custom={c.id}
                title={t.mineItemTip(c.label)}
                onDragStart={(e) => e.dataTransfer.setData("text/plain", CUSTOM_DRAG + c.id)}
                {...pressable(CUSTOM_DRAG + c.id)}
                onDoubleClick={() => setEditing(c.id)}
              >
                <button className="edit" title={t.edit} aria-label={t.edit} onClick={() => setEditing(c.id)}>
                  ✎
                </button>
                <Icon name={look.icon} size={22} glyph={look.glyph} />
                <span className="lbl">{c.label}</span>
              </div>
            );
          })}
        </div>
      )}
      {libOnly.length > 0 && (
        <>
          <div className="libcat" title={t.libraryTip}>
            {t.library}
          </div>
          <div className="items" id="lib">
            {libOnly.map((d) => (
              <div
                key={d.label}
                className="item mine lib"
                draggable
                data-lib={d.label}
                title={t.libItemTip(d.label)}
                onDragStart={(e) => e.dataTransfer.setData("text/plain", LIB_DRAG + d.label)}
                {...pressable(LIB_DRAG + d.label)}
              >
                <button className="edit" title={t.libRemove} aria-label={t.libRemove} onClick={() => void dropFromLibrary(d.label)}>
                  ✕
                </button>
                <Icon name={d.icon ?? typeInfo(d.base).icon} size={22} glyph={d.glyph} />
                <span className="lbl">{d.label}</span>
              </div>
            ))}
          </div>
        </>
      )}
      {CATEGORIES.map((c) => (
        <div key={c}>
          <div className="cat">
            <span className="lbl">{catLabel(c)}</span>
          </div>
          <div className="items">
            {Object.entries(NODE_TYPES)
              .filter(([, info]) => info.cat === c)
              .map(([k, info]) => (
                <div key={k} className="item" draggable data-type={k} title={t.itemTip(typeLabel(k))} onDragStart={(e) => e.dataTransfer.setData("text/plain", k)} {...pressable(k)}>
                  <Icon name={info.icon} size={22} />
                  <span className="lbl">{typeLabel(k)}</span>
                </div>
              ))}
          </div>
        </div>
      ))}
      {editing !== undefined && <CustomTypeEditor id={editing} onClose={() => setEditing(undefined)} />}
    </aside>
  );
}
