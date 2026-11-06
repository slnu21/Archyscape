import { useState } from "react";
import { tr } from "../i18n";
import { useEditor } from "../store/editor";
import { Rich } from "./Rich";
import guide from "../../../AGENT-GUIDE.md?raw";
import cli from "../../cli-dist/archyscape.mjs?raw";
import { exportImage } from "./fileActions";

/** 내보내기 › 에이전트 — AI 에이전트가 이 문서 파일을 직접 읽고 고치게: 매뉴얼 + CLI */
export function AgentPanel() {
  const filePath = useEditor((s) => s.filePath);
  const [copied, setCopied] = useState("");
  const t = tr().agent;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(guide);
      setCopied(t.copied);
    } catch {
      setCopied(tr().common.copyFailed);
    }
    setTimeout(() => setCopied(""), 1600);
  };
  const file = filePath ?? t.docFile;
  return (
    <div className="imgpanel viewerpanel">
      <div className="vpbody">
        <p>
          <Rich text={t.intro} />
        </p>
        <ol className="meta">
          <li>{t.step1}</li>
          <li>
            <Rich text={t.step2(file)} />
          </li>
          <li>{t.step3}</li>
        </ol>
        <pre id="agentGuide" className="guidepeek">{guide.slice(0, 900)}…</pre>
      </div>
      <div className="mfoot">
        <span className="meta">{copied || t.size(Math.round(guide.length / 1024), Math.round(cli.length / 1024))}</span>
        <button className="btn" id="agSaveGuide" onClick={() => exportImage(guide, "AGENT-GUIDE.md", "md")}>
          {t.saveGuide}
        </button>
        <button className="btn" id="agSaveCli" onClick={() => exportImage(cli, "archyscape.mjs", "mjs")}>
          {t.saveCli}
        </button>
        <button className="btn primary" id="agCopy" onClick={copy}>
          {t.copyGuide}
        </button>
      </div>
    </div>
  );
}