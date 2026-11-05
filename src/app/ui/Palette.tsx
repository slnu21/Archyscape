import { useState } from "react";
import { CATEGORIES, NODE_TYPES } from "../core/catalog";
import { typeInfo } from "../core/catalog";
import { customTypes, nodeInfo } from "../core/custom";
import { libraryOnly } from "../core/library";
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
      <div className="cat">
        내 개체
        <button className="catadd" id="ctNew" title="이름을 붙여 쓰는 나만의 개체 만들기" onClick={() => setEditing(null)}>
          ＋ 새 개체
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
                title={`${c.label} — 캔버스로 끌어다 놓기 · 두 번 눌러 고치기`}
                onDragStart={(e) => e.dataTransfer.setData("text/plain", CUSTOM_DRAG + c.id)}
                onDoubleClick={() => setEditing(c.id)}
              >
                <button className="edit" title="고치기" onClick={() => setEditing(c.id)}>
                  ✎
                </button>
                <Icon name={look.icon} size={22} glyph={look.glyph} />
                {c.label}
              </div>
            );
          })}
        </div>
      ) : (
        !libOnly.length && <div className="meta mineEmpty">CCTV·PLC 처럼 기본 목록에 없는 것은 ＋ 새 개체로 만들어 쓰세요.</div>
      )}
      {libOnly.length > 0 && (
        <>
          <div className="libcat" title="다른 문서에서 저장해 둔 내 개체 — 끌어다 놓으면 이 문서에도 추가됩니다">
            라이브러리
          </div>
          <div className="items" id="lib">
            {libOnly.map((d) => (
              <div
                key={d.label}
                className="item mine lib"
                draggable
                data-lib={d.label}
                title={`${d.label} (라이브러리) — 끌어다 놓으면 이 문서에 추가`}
                onDragStart={(e) => e.dataTransfer.setData("text/plain", LIB_DRAG + d.label)}
              >
                <button className="edit" title="라이브러리에서 빼기" onClick={() => void dropFromLibrary(d.label)}>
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
      {editing !== undefined && <CustomTypeEditor id={editing} onClose={() => setEditing(undefined)} />}
    </aside>
  );
}
