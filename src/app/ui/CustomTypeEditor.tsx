import { useEffect, useState } from "react";
import { CATEGORIES, NODE_TYPES, typeInfo } from "../core/catalog";
import { addCustomType, CUSTOM_ICONS, customTypeById, customUsage, deleteCustomType, MAX_GLYPH, updateCustomType } from "../core/custom";
import { catLabel, tr, typeLabel } from "../i18n";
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
  const t = tr().custom, c = tr().common;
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
    showToast(t.deleted(cur.label, used, typeLabel(cur.base)));
    onClose();
  };

  return (
    <div id="modal" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="mbox ctype" role="dialog" aria-label={t.dialog}>
        <div className="mhead">
          <b>{cur ? t.editTitle : t.newTitle}</b>
          <button className="x" id="ctClose" title={c.close} aria-label={c.close} onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="ctbody">
          <div className="ctpreview">
            <div className="item">
              <Icon name={shown} size={26} glyph={glyph.trim() || undefined} />
              {label.trim() || c.name}
            </div>
          </div>
          <div className="ctfields">
            <label className="fld">
              <span>{c.name}</span>
              <input
                id="ctLabel"
                autoFocus
                value={label}
                placeholder={t.namePh}
                onChange={(e) => setLabel(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && save()}
              />
            </label>
            <label className="fld">
              <span>{t.behavior}</span>
              <select id="ctBase" value={base} onChange={(e) => setBase(e.target.value)} title={t.behaviorTip}>
                {CATEGORIES.map((cat) => (
                  <optgroup key={cat} label={catLabel(cat)}>
                    {Object.entries(NODE_TYPES)
                      .filter(([, info]) => info.cat === cat)
                      .map(([k, info]) => (
                        <option key={k} value={k} disabled={locked(k)}>
                          {k === "note" ? t.plainCard : typeLabel(k)}
                          {info.group ? t.group : ""}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            </label>
            <label className="fld">
              <span>{t.glyph}</span>
              <input
                id="ctGlyph"
                value={glyph}
                maxLength={MAX_GLYPH * 2}
                placeholder={t.glyphPh(MAX_GLYPH)}
                onChange={(e) => setGlyph([...e.target.value].slice(0, MAX_GLYPH).join(""))}
              />
            </label>
          </div>
        </div>
        <div className="sub">{t.icon}</div>
        <div className="ctgrid">
          {CUSTOM_ICONS.map((k) => (
            <button key={k} className={`cticon ${shown === k && !glyph.trim() ? "on" : ""}`} data-icon={k} title={k} aria-label={k} onClick={() => (setIcon(k), setGlyph(""))}>
              <Icon name={k} size={20} />
            </button>
          ))}
        </div>
        <div className="mfoot">
          {cur && (
            <button className="btn danger" id="ctDel" onClick={remove} title={t.deleteTip} aria-label={t.deleteTip}>
              {c.delete}
            </button>
          )}
          <span className="meta">
            {cur ? (used ? t.used(used) : t.unused) : t.inDoc}
            <label className="ctlib" title={t.toLibTip}>
              <input id="ctLib" type="checkbox" checked={toLib} onChange={(e) => setToLib(e.target.checked)} /> {t.toLib}
            </label>
          </span>
          <button className="btn" onClick={onClose}>
            {c.cancel}
          </button>
          <button className="btn primary" id="ctSave" disabled={!label.trim()} onClick={save}>
            {cur ? c.save : t.create}
          </button>
        </div>
      </div>
    </div>
  );
}
