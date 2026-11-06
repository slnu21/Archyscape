import { useState } from "react";
import { CATEGORIES, NODE_TYPES } from "../core/catalog";
import { typeInfo } from "../core/catalog";
import { customTypes, nodeInfo } from "../core/custom";
import { libraryOnly } from "../core/library";
import { catLabel, tr, typeLabel } from "../i18n";
import { useEditor } from "../store/editor";
import { CustomTypeEditor } from "./CustomTypeEditor";
import { Icon } from "./icons";
import { dropFromLibrary, useSession } from "./session";

/** 끌어 놓기 데이터 — 사용자 개체는 "custom:<id>" */
export const CUSTOM_DRAG = "custom:";
/** 라이브러리 항목은 "lib:<이름>" */
export const LIB_DRAG = "lib:";

export function Palette() {
  const tool = useEditor((s) => s.tool);
  const set = useEditor((s) => s.set);
  const doc = useEditor((s) => s.doc);
  /** 열린 편집기: undefined = 닫힘, null = 새로 만들기, 문자열 = 그 종류 고치기 */
  const [editing, setEditing] = useState<string | null | undefined>(undefined);
  const mine = customTypes(doc);
  const library = useSession((s) => s.library);
  const libOnly = libraryOnly(library, doc);
  const t = tr().palette;
  return (
    <aside id="palette">
      <div className="tools">
        <button className={tool === "select" ? "on" : ""} onClick={() => set({ tool: "select", pending: null })} title={t.selectTip}>
          <Icon name="cursor" size={15} /> {t.select} <kbd>V</kbd>
        </button>
        <button className={tool === "connect" ? "on" : ""} onClick={() => set({ tool: "connect", pending: null })} title={t.connectTip}>
          <Icon name="link" size={15} /> {t.connect} <kbd>C</kbd>
        </button>
      </div>
      <div className="cat">
        {t.mine}
        <button className="catadd" id="ctNew" title={t.newCustomTip} onClick={() => setEditing(null)}>
          {t.newCustom}
        </button>
      </div>
      {mine.length > 0 ? (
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
                onDoubleClick={() => setEditing(c.id)}
              >
                <button className="edit" title={t.edit} onClick={() => setEditing(c.id)}>
                  ✎
                </button>
                <Icon name={look.icon} size={22} glyph={look.glyph} />
                {c.label}
              </div>
            );
          })}
        </div>
      ) : (
        !libOnly.length && <div className="meta mineEmpty">{t.mineEmpty}</div>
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
              >
                <button className="edit" title={t.libRemove} onClick={() => void dropFromLibrary(d.label)}>
                  ✕
                </button>
                <Icon name={d.icon ?? typeInfo(d.base).icon} size={22} glyph={d.glyph} />
                {d.label}
              </div>
            ))}
          </div>
        </>
      )}
      {CATEGORIES.map((c) => (
        <div key={c}>
          <div className="cat">{catLabel(c)}</div>
          <div className="items">
            {Object.entries(NODE_TYPES)
              .filter(([, info]) => info.cat === c)
              .map(([k, info]) => (
                <div key={k} className="item" draggable data-type={k} title={t.itemTip(typeLabel(k))} onDragStart={(e) => e.dataTransfer.setData("text/plain", k)}>
                  <Icon name={info.icon} size={22} />
                  {typeLabel(k)}
                </div>
              ))}
          </div>
        </div>
      ))}
      {editing !== undefined && <CustomTypeEditor id={editing} onClose={() => setEditing(undefined)} />}
    </aside>
  );
}
