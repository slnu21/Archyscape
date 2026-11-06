import { lazy, Suspense, useState } from "react";
import { toJson, toMarkdown } from "../core/exporter";
import { tr } from "../i18n";
import { useEditor } from "../store/editor";
import { ImagePanel } from "./ImagePanel";
// 뷰어 번들·CLI 를 문자열로 품은 탭은 따로 나눠 필요할 때 읽는다(앱 첫 로딩을 가볍게)
const ViewerPanel = lazy(() => import("./ViewerPanel").then((m) => ({ default: m.ViewerPanel })));
const AgentPanel = lazy(() => import("./AgentPanel").then((m) => ({ default: m.AgentPanel })));
const Loading = () => <div className="vpbody meta">{tr().common.loading}</div>;

type Tab = "md" | "json" | "image" | "viewer" | "agent";

export function ExportModal({ onClose, onSaveFile }: { onClose: () => void; onSaveFile?: (tab: "md" | "json", text: string) => void }) {
  const doc = useEditor((s) => s.doc);
  const impact = useEditor((s) => s.impact);
  const [tab, setTab] = useState<Tab>("md");
  const [copied, setCopied] = useState("");
  const t = tr().export, c = tr().common;
  const text = tab === "md" ? toMarkdown(doc, { impactOf: impact ?? undefined }) : tab === "json" ? toJson(doc) : "";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(c.copied);
    } catch {
      setCopied(c.copyFailed);
    }
    setTimeout(() => setCopied(""), 1200);
  };

  return (
    <div id="modal" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="mbox" role="dialog" aria-label={t.title}>
        <div className="mhead">
          <b>{t.title}</b>
          <div className="tabs">
            <button className={tab === "md" ? "on" : ""} data-tab="md" onClick={() => setTab("md")}>
              {t.tabMd}
            </button>
            <button className={tab === "json" ? "on" : ""} data-tab="json" onClick={() => setTab("json")}>
              Archyscape JSON
            </button>
            <button className={tab === "image" ? "on" : ""} data-tab="image" onClick={() => setTab("image")}>
              {t.tabImage}
            </button>
            <button className={tab === "viewer" ? "on" : ""} data-tab="viewer" onClick={() => setTab("viewer")}>
              {t.tabViewer}
            </button>
            <button className={tab === "agent" ? "on" : ""} data-tab="agent" onClick={() => setTab("agent")}>
              {t.tabAgent}
            </button>
          </div>
          <button className="x" id="mClose" title={c.close} onClick={onClose}>
            ✕
          </button>
        </div>
        {tab === "image" ? (
          <ImagePanel />
        ) : tab === "viewer" ? (
          <Suspense fallback={<Loading />}>
            <ViewerPanel />
          </Suspense>
        ) : tab === "agent" ? (
          <Suspense fallback={<Loading />}>
            <AgentPanel />
          </Suspense>
        ) : (
          <>
            <pre id="mBody">{text}</pre>
            <div className="mfoot">
              <span className="meta">
                {tab === "md" ? t.mdNote : t.jsonNote}
              </span>
              {onSaveFile && (
                <button className="btn" id="mSave" onClick={() => onSaveFile(tab, text)}>
                  {t.saveFile}
                </button>
              )}
              <button className="btn" id="mCopy" onClick={copy}>
                {copied || c.copy}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
