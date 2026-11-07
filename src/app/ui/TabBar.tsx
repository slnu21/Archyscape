import { crumbs } from "../core/tabs";
import { tr } from "../i18n";
import { useEditor } from "../store/editor";
import { closeTab, switchTab, tabDirty, tabState, tabTitle, useTabs } from "./tabs";

/** 열린 파일 탭 — 하나뿐이면 그리지 않는다. 오른쪽에 연결 경로(본사 › 전산실 A) */
export function TabBar() {
  const tabs = useTabs((s) => s.tabs);
  const active = useTabs((s) => s.active);
  // 지금 탭의 제목·변경 표시가 바뀌면 다시 그린다
  useEditor((s) => s.history.present !== s.saved);
  useEditor((s) => s.filePath);
  useEditor((s) => s.doc.title);
  if (tabs.length <= 1) return null;
  const t = tr().tabs;
  const title = (id: string) => {
    const s = tabState(id);
    return s ? tabTitle(s) : "";
  };
  const path = crumbs(tabs, active);
  return (
    <nav id="tabs" aria-label={t.label}>
      <div className="tablist" role="tablist">
        {tabs.map((x) => (
          <div key={x.id} className={`tab ${x.id === active ? "on" : ""} ${x.parent ? "child" : ""}`} data-tab={x.id} role="tab" aria-selected={x.id === active} title={tabState(x.id)?.filePath ?? ""}>
            <button className="tname" onClick={() => switchTab(x.id)} onAuxClick={(e) => e.button === 1 && void closeTab(x.id)}>
              {x.parent && <span className="tsub">↳ </span>}
              {title(x.id)}
              {tabDirty(x.id) && <b className="dirty"> ●</b>}
            </button>
            <button className="tx" title={t.close} aria-label={t.close} onClick={() => void closeTab(x.id)}>
              ✕
            </button>
          </div>
        ))}
      </div>
      {path.length > 1 && (
        <div className="crumbs" id="crumbs" title={t.parentTip}>
          {path.map((id, i) => (
            <span key={id}>
              {i > 0 && <span className="csep">›</span>}
              {i < path.length - 1 ? (
                <button className="linkbtn" onClick={() => switchTab(id)}>
                  {title(id)}
                </button>
              ) : (
                <b>{title(id)}</b>
              )}
            </span>
          ))}
        </div>
      )}
    </nav>
  );
}
