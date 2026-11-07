import { tr } from "../i18n";
import { useEditor } from "../store/editor";
import { newDocument } from "./fileActions";
import { importCsv } from "./ImportModal";
import { Rich } from "./Rich";
import { finishIntro, useSession } from "./session";

/** 첫 실행 안내 — 세 가지(레이어·올려놓기·쓰기). 한 번 닫으면 다시 나오지 않는다. */
export function Intro() {
  const done = useSession((s) => s.introDone);
  if (done) return null;
  const t = tr().intro;
  return (
    <div id="intro" role="note">
      <b>{t.title}</b>
      <ol>
        {t.tips.map((tip, i) => (
          <li key={i}>
            <Rich text={tip} />
          </li>
        ))}
      </ol>
      <button className="btn primary" id="introOk" onClick={() => void finishIntro()}>
        {t.ok}
      </button>
    </div>
  );
}

/** 빈 문서 안내 — 캔버스 가운데. 끌어 놓기는 아래 캔버스로 지나가게(단추만 눌린다). */
export function EmptyHint() {
  const empty = useEditor((s) => s.doc.nodes.length === 0);
  if (!empty) return null;
  const t = tr().empty;
  return (
    <div id="emptyHint">
      <b>{t.title}</b>
      <ul>
        {t.lines.map((l, i) => (
          <li key={i}>
            <Rich text={l} />
          </li>
        ))}
      </ul>
      <div className="row">
        <button className="btn primary" id="emptyImport" onClick={() => void importCsv()}>
          {t.importCsv}
        </button>
        <button className="btn" id="emptySample" onClick={() => void newDocument(true)}>
          {t.sample}
        </button>
      </div>
    </div>
  );
}
