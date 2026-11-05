import { useState } from "react";
import { useEditor } from "../store/editor";
import guide from "../../../AGENT-GUIDE.md?raw";
import cli from "../../cli-dist/archyscape.mjs?raw";
import { exportImage } from "./fileActions";

/** 내보내기 › 에이전트 — AI 에이전트가 이 문서 파일을 직접 읽고 고치게: 매뉴얼 + CLI */
export function AgentPanel() {
  const filePath = useEditor((s) => s.filePath);
  const [copied, setCopied] = useState("");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(guide);
      setCopied("복사됨 — 에이전트에게 붙여 넣으세요");
    } catch {
      setCopied("복사 실패");
    }
    setTimeout(() => setCopied(""), 1600);
  };
  const file = filePath ?? "문서.archyscape";
  return (
    <div className="imgpanel viewerpanel">
      <div className="vpbody">
        <p>
          Claude Code 같은 <b>AI 에이전트가 이 문서 파일을 직접 읽고 고치게</b> 할 수 있어요. 에이전트에게 <b>매뉴얼</b>을 주고, 고친 뒤에는 <b>CLI</b> 로 검사하게 하세요. 앱은 열어 둔 파일이 밖에서 바뀌면 다시 불러올지 묻습니다.
        </p>
        <ol className="meta">
          <li>매뉴얼을 복사해 에이전트에게 붙여 넣거나, 파일로 저장해 작업 폴더에 둡니다.</li>
          <li>
            CLI(<code>archyscape.mjs</code>, Node 18+)를 저장해 두면 에이전트가 <code>node archyscape.mjs validate "{file}"</code> 로 검사하고, <code>summary</code>·<code>impact</code>·<code>list</code>·<code>new-id</code> 로 묻고 답합니다.
          </li>
          <li>에이전트에게 파일을 고치게 하기 전에 앱에서 저장해 두세요.</li>
        </ol>
        <pre id="agentGuide" className="guidepeek">{guide.slice(0, 900)}…</pre>
      </div>
      <div className="mfoot">
        <span className="meta">{copied || `매뉴얼 ${Math.round(guide.length / 1024)} KB · CLI ${Math.round(cli.length / 1024)} KB`}</span>
        <button className="btn" id="agSaveGuide" onClick={() => exportImage(guide, "AGENT-GUIDE.md", "md")}>
          매뉴얼 저장…
        </button>
        <button className="btn" id="agSaveCli" onClick={() => exportImage(cli, "archyscape.mjs", "mjs")}>
          CLI 저장…
        </button>
        <button className="btn primary" id="agCopy" onClick={copy}>
          매뉴얼 복사
        </button>
      </div>
    </div>
  );
}