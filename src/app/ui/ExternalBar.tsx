import { baseName } from "../core/filename";
import { isDirty, useEditor } from "../store/editor";
import { dismissExternal, reloadExternal, useWatch } from "./watch";

/** 열어 둔 파일이 밖에서(에이전트·다른 프로그램) 바뀌었을 때 */
export function ExternalBar() {
  const changed = useWatch((s) => s.changed);
  const dirty = useEditor(isDirty);
  if (!changed) return null;
  return (
    <div id="external" className="topbar" role="alert">
      <span>
        <b>{baseName(changed.path)}</b> 이(가) 밖에서 바뀌었어요
        {dirty && <span className="warnText"> · 다시 불러오면 여기서 고친 내용은 사라져요</span>}
      </span>
      <button className="btn primary" id="extReload" onClick={() => void reloadExternal()}>
        다시 불러오기
      </button>
      <button className="btn" id="extDismiss" title="이번 변경은 무시하고 지금 내용을 유지(저장하면 밖의 변경을 덮어씁니다)" onClick={dismissExternal}>
        무시
      </button>
    </div>
  );
}