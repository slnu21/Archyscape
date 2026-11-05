import { useState } from "react";
import { toJson, toMarkdown } from "../core/exporter";
import { useEditor } from "../store/editor";
import { ImagePanel } from "./ImagePanel";
import { ViewerPanel } from "./ViewerPanel";

type Tab = "md" | "json" | "image" | "viewer";

export function ExportModal({ onClose, onSaveFile }: { onClose: () => void; onSaveFile?: (tab: "md" | "json", text: string) => void }) {
  const doc = useEditor((s) => s.doc);
  const impact = useEditor((s) => s.impact);
  const [tab, setTab] = useState<Tab>("md");
  const [copied, setCopied] = useState("");
  const text = tab === "md" ? toMarkdown(doc, { impactOf: impact ?? undefined }) : tab === "json" ? toJson(doc) : "";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied("복사됨");
    } catch {
      setCopied("복사 실패");
    }
    setTimeout(() => setCopied(""), 1200);
  };

  return (
    <div id="modal" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="mbox" role="dialog" aria-label="내보내기">
        <div className="mhead">
          <b>내보내기</b>
          <div className="tabs">
            <button className={tab === "md" ? "on" : ""} data-tab="md" onClick={() => setTab("md")}>
              AI 컨텍스트 (Markdown)
            </button>
            <button className={tab === "json" ? "on" : ""} data-tab="json" onClick={() => setTab("json")}>
              Archyscape JSON
            </button>
            <button className={tab === "image" ? "on" : ""} data-tab="image" onClick={() => setTab("image")}>
              이미지 (PNG·SVG)
            </button>
            <button className={tab === "viewer" ? "on" : ""} data-tab="viewer" onClick={() => setTab("viewer")}>
              뷰어 (HTML)
            </button>
          </div>
          <button className="x" id="mClose" title="닫기 (Esc)" onClick={onClose}>
            ✕
          </button>
        </div>
        {tab === "image" ? (
          <ImagePanel />
        ) : tab === "viewer" ? (
          <ViewerPanel />
        ) : (
          <>
            <pre id="mBody">{text}</pre>
            <div className="mfoot">
              <span className="meta">
                {tab === "md" ? "AI 에이전트 프롬프트에 그대로 붙여 넣는 요약 — 원본과 같은 id 를 씁니다." : "원본 모델(.archyscape 와 같은 내용)."}
              </span>
              {onSaveFile && (
                <button className="btn" id="mSave" onClick={() => onSaveFile(tab, text)}>
                  파일로 저장…
                </button>
              )}
              <button className="btn" id="mCopy" onClick={copy}>
                {copied || "복사"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
