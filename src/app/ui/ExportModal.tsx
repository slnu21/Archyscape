import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { type Bundle, collectLinked, mapBundle } from "../core/bundle";
import { readDocument } from "../platform/docio";
import type { ViewerLinked } from "../core/viewerHtml";
import { redactDoc } from "../core/redact";
import { chooseHideIp, useSession } from "./session";
import { toJson, toMarkdown, toMarkdownBundle } from "../core/exporter";
import { tr } from "../i18n";
import { useEditor } from "../store/editor";
import { ImagePanel } from "./ImagePanel";
// 뷰어 번들·CLI 를 문자열로 품은 탭은 따로 나눠 필요할 때 읽는다(앱 첫 로딩을 가볍게)
const ViewerPanel = lazy(() => import("./ViewerPanel").then((m) => ({ default: m.ViewerPanel })));
const AgentPanel = lazy(() => import("./AgentPanel").then((m) => ({ default: m.AgentPanel })));
const Loading = () => <div className="vpbody meta">{tr().common.loading}</div>;

type Tab = "md" | "json" | "image" | "viewer" | "agent";

export function ExportModal({ onClose, onSaveFile }: { onClose: () => void; onSaveFile?: (tab: "md" | "json", text: string) => void }) {
  const raw = useEditor((s) => s.doc);
  const hideIp = useSession((s) => s.hideIp);
  // IP 숨기기는 모든 탭(Markdown·JSON·이미지·뷰어)에 — 에이전트 탭은 문서를 싣지 않는다
  const doc = useMemo(() => (hideIp ? redactDoc(raw) : raw), [raw, hideIp]);
  const impact = useEditor((s) => s.impact);
  const [tab, setTab] = useState<Tab>("md");
  const [copied, setCopied] = useState("");
  const t = tr().export, c = tr().common;
  // 상세 파일 포함(AI 컨텍스트·뷰어) — ↗ 로 이어진 파일을 차례로 읽는다. 맨 위는 지금 고친 그대로
  const filePath = useEditor((s) => s.filePath);
  const hasRefs = raw.nodes.some((n) => n.ref);
  const [withLinked, setWithLinked] = useState(true);
  const [bundle, setBundle] = useState<Bundle | null>(null);
  const useLinked = hasRefs && withLinked && !!filePath;
  useEffect(() => {
    setBundle(null);
    if (!useLinked) return;
    let alive = true;
    void collectLinked(raw, filePath!, readDocument).then((b) => alive && setBundle(b));
    return () => {
      alive = false;
    };
  }, [raw, filePath, useLinked]);
  const shown = useMemo(() => (bundle && useLinked ? (hideIp ? mapBundle(bundle, redactDoc) : bundle) : null), [bundle, useLinked, hideIp]);
  const linked: ViewerLinked | undefined = shown ? { root: shown.files[0].key, files: shown.files.slice(1).map((f) => ({ key: f.key, doc: f.doc })), links: shown.links } : undefined;
  const opts = { impactOf: impact ?? undefined };
  const text = tab === "md" ? (shown ? toMarkdownBundle(shown, opts) : toMarkdown(doc, opts)) : tab === "json" ? toJson(doc) : "";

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
          <button className="x" id="mClose" title={c.close} aria-label={c.close} onClick={onClose}>
            ✕
          </button>
        </div>
        {tab !== "agent" && (
          <div className="mopts">
            <label className="hideip" title={t.hideIpTip}>
              <input id="mHideIp" type="checkbox" checked={hideIp} onChange={(e) => void chooseHideIp(e.target.checked)} /> {t.hideIp}
            </label>
            {hideIp && <span className="meta">{t.hideIpTip}</span>}
            {hasRefs && (tab === "md" || tab === "viewer") && (
              <>
                <label className="hideip" title={t.linkedTip}>
                  <input id="mLinked" type="checkbox" checked={withLinked} onChange={(e) => setWithLinked(e.target.checked)} /> {t.linked}
                </label>
                {withLinked && (
                  <span className="meta" id="mLinkedNote">
                    {!filePath ? t.linkedNeedSave : shown ? t.linkedCount(shown.files.length - 1, shown.missing.length) : t.linkedLoading}
                  </span>
                )}
              </>
            )}
          </div>
        )}
        {tab === "image" ? (
          <ImagePanel doc={doc} />
        ) : tab === "viewer" ? (
          <Suspense fallback={<Loading />}>
            <ViewerPanel doc={doc} linked={linked} />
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
