import { useEffect, useState } from "react";
import { CATEGORIES, NODE_TYPES, typeInfo } from "../core/catalog";
import { addCustomType, CUSTOM_ICONS, customTypeById, customUsage, deleteCustomType, MAX_GLYPH, updateCustomType } from "../core/custom";
import { useEditor } from "../store/editor";
import { Icon } from "./icons";
import { inLibrary } from "../core/library";
import { dropFromLibrary, saveToLibrary, useSession } from "./session";
import { showToast } from "./Toast";

/** 사용자 개체 만들기·고치기. id 가 없으면 새로 만든다. */
export function CustomTypeEditor({ id, onClose }: { id: string | null; onClose: () => void }) {
  const doc = useEditor((s) => s.doc);
  const apply = useEditor((s) => s.apply);
  const cur = id ? customTypeById(doc, id) : undefined;
  const [label, setLabel] = useState(cur?.label ?? "");
  const [base, setBase] = useState(cur?.base ?? "note");
  const [icon, setIcon] = useState<string | undefined>(cur?.icon ?? (cur ? undefined : "generic"));
  const [glyph, setGlyph] = useState(cur?.glyph ?? "");
  const used = id ? customUsage(doc, id) : 0;
  const library = useSession((s) => s.library);
  // 새 개체는 라이브러리에도 기본으로 — 다른 문서에서도 쓰라고 만드는 경우가 많다
  const [toLib, setToLib] = useState(cur ? inLibrary(library, cur.label) : true);
  const shown = icon ?? typeInfo(base).icon;
  // 쓰는 요소가 있으면 그룹 ↔ 일반을 넘나드는 기준은 고를 수 없다(좌표 의미가 다름)
  const locked = (k: string) => used > 0 && !!NODE_TYPES[k].group !== !!typeInfo(cur!.base).group;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const save = () => {
    const def = { label, base, icon, glyph };
    if (!label.trim()) return;
    if (cur) apply((d) => updateCustomType(d, cur.id, def));
    else apply((d) => addCustomType(d, def).doc);
    const libDef = { label: label.trim(), base, icon, glyph: glyph.trim() || undefined };
    if (toLib) void saveToLibrary(libDef, cur && cur.label !== libDef.label ? cur.label : undefined);
    else if (cur && inLibrary(library, cur.label)) void dropFromLibrary(cur.label);
    onClose();
  };
  const remove = () => {
    if (!cur) return;
    apply((d) => deleteCustomType(d, cur.id));
    showToast(`'${cur.label}' 삭제${used ? ` · 요소 ${used}개는 ${typeInfo(cur.base).label}(으)로 남음` : ""} · Ctrl+Z 로 취소`);
    onClose();
  };

  return (
    <div id="modal" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="mbox ctype" role="dialog" aria-label="내 개체">
        <div className="mhead">
          <b>{cur ? "내 개체 고치기" : "새 개체 만들기"}</b>
          <button className="x" id="ctClose" title="닫기 (Esc)" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="ctbody">
          <div className="ctpreview">
            <div className="item">
              <Icon name={shown} size={26} glyph={glyph.trim() || undefined} />
              {label.trim() || "이름"}
            </div>
          </div>
          <div className="ctfields">
            <label className="fld">
              <span>이름</span>
              <input
                id="ctLabel"
                autoFocus
                value={label}
                placeholder="예: CCTV, PLC, NAS"
                onChange={(e) => setLabel(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && save()}
              />
            </label>
            <label className="fld">
              <span>동작</span>
              <select id="ctBase" value={base} onChange={(e) => setBase(e.target.value)} title="그룹 여부·관계 제안 등은 이 종류를 따릅니다">
                {CATEGORIES.map((c) => (
                  <optgroup key={c} label={c}>
                    {Object.entries(NODE_TYPES)
                      .filter(([, t]) => t.cat === c)
                      .map(([k, t]) => (
                        <option key={k} value={k} disabled={locked(k)}>
                          {k === "note" ? "일반 카드" : t.label}
                          {t.group ? " (그룹)" : ""}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            </label>
            <label className="fld">
              <span>글자</span>
              <input
                id="ctGlyph"
                value={glyph}
                maxLength={MAX_GLYPH * 2}
                placeholder={`아이콘 대신 ${MAX_GLYPH}자까지(선택)`}
                onChange={(e) => setGlyph([...e.target.value].slice(0, MAX_GLYPH).join(""))}
              />
            </label>
          </div>
        </div>
        <div className="sub">아이콘</div>
        <div className="ctgrid">
          {CUSTOM_ICONS.map((k) => (
            <button key={k} className={`cticon ${shown === k && !glyph.trim() ? "on" : ""}`} data-icon={k} title={k} onClick={() => (setIcon(k), setGlyph(""))}>
              <Icon name={k} size={20} />
            </button>
          ))}
        </div>
        <div className="mfoot">
          {cur && (
            <button className="btn danger" id="ctDel" onClick={remove} title="요소는 남고 기본 종류로 돌아갑니다">
              삭제
            </button>
          )}
          <span className="meta">
            {cur ? (used ? `이 개체로 만든 요소 ${used}개 — 고치면 함께 바뀝니다` : "아직 쓰는 요소 없음") : "문서에 저장되어 파일과 함께 다닙니다"}
            <label className="ctlib" title="이 PC 의 라이브러리에 두면 다른 문서의 팔레트에도 나옵니다">
              <input id="ctLib" type="checkbox" checked={toLib} onChange={(e) => setToLib(e.target.checked)} /> 라이브러리에도 저장
            </label>
          </span>
          <button className="btn" onClick={onClose}>
            취소
          </button>
          <button className="btn primary" id="ctSave" disabled={!label.trim()} onClick={save}>
            {cur ? "저장" : "만들기"}
          </button>
        </div>
      </div>
    </div>
  );
}
