import { useState } from "react";
import { crumbs, moveTab } from "../core/tabs";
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
  /** 끄는 탭과 놓일 자리(그 탭 앞) */
  const [drag, setDrag] = useState<{ id: string; at: number | null } | null>(null);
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
        {tabs.map((x, i) => (
          <div
            key={x.id}
            className={`tab ${x.id === active ? "on" : ""} ${x.parent ? "child" : ""} ${drag?.id === x.id ? "dragging" : ""} ${drag && drag.at === i && drag.id !== x.id ? "dropbefore" : ""}`}
            data-tab={x.id}
            role="tab"
            aria-selected={x.id === active}
            title={tabState(x.id)?.filePath ?? ""}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData("text/x-archyscape-tab", x.id);
              e.dataTransfer.effectAllowed = "move";
              setDrag({ id: x.id, at: null });
            }}
            onDragOver={(e) => {
              if (!drag) return;
              e.preventDefault();
              if (drag.at !== i) setDrag({ ...drag, at: i });
            }}
            onDrop={(e) => {
              e.preventDefault();
              const id = e.dataTransfer.getData("text/x-archyscape-tab");
              const from = tabs.findIndex((t) => t.id === id);
              // 앞에 놓기 — 오른쪽으로 옮기면 빠진 자리만큼 하나 당긴다
              if (from >= 0) useTabs.setState({ tabs: moveTab(tabs, id, from < i ? i - 1 : i) });
              setDrag(null);
            }}
            onDragEnd={() => setDrag(null)}
          >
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
