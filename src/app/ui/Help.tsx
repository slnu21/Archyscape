import { useEffect, useState } from "react";
import { tr } from "../i18n";
import { Rich } from "./Rich";

/** 단축키 도움말 — 확대 단추 줄의 ? 로 연다(패널 자리를 늘 차지하지 않게) */
export function HelpButton() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest("#help, #zHelp")) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", off);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("pointerdown", off);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);
  const t = tr().panel;
  return (
    <>
      <button id="zHelp" className={open ? "on" : ""} title={t.keys} aria-label={t.keys} aria-expanded={open} onClick={() => setOpen(!open)}>
        ?
      </button>
      {open && (
        <div id="help">
          <h3>{t.keys}</h3>
          <ul className="keys">
            {t.keyList.map((k) => (
              <li key={k}>
                <Rich text={k} />
              </li>
            ))}
          </ul>
          <p className="meta">
            <Rich text={t.example} />
          </p>
        </div>
      )}
    </>
  );
}
