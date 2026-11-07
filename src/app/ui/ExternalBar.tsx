import { baseName } from "../core/filename";
import { tr } from "../i18n";
import { isDirty, useEditor } from "../store/editor";
import { dismissExternal, reloadExternal, useWatch } from "./watch";

/** 열어 둔 파일이 밖에서(에이전트·다른 프로그램) 바뀌었을 때 */
export function ExternalBar() {
  const changed = useWatch((s) => s.changed);
  const dirty = useEditor(isDirty);
  if (!changed) return null;
  const t = tr().external;
  return (
    <div id="external" className="topbar" role="alert">
      <span>
        <b>{baseName(changed.path)}</b> {t.changed}
        {dirty && <span className="warnText">{t.dirtyWarn}</span>}
      </span>
      <button className="btn primary" id="extReload" onClick={() => void reloadExternal()}>
        {t.reload}
      </button>
      <button className="btn" id="extDismiss" title={t.ignoreTip} aria-label={t.ignoreTip} onClick={dismissExternal}>
        {t.ignore}
      </button>
    </div>
  );
}