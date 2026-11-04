import { layerById, layerIndex } from "../core/query";
import { useEditor } from "../store/editor";
import { layerColor } from "./theme";

/** 캔버스 좌상단: 현재 레이어 · 비춰 보기 · 도움말 */
export function Badge() {
  const doc = useEditor((s) => s.doc);
  const layer = useEditor((s) => s.layer);
  const mode = useEditor((s) => s.mode);
  const tool = useEditor((s) => s.tool);
  const pending = useEditor((s) => s.pending);
  const ghost = useEditor((s) => s.ghost);
  const set = useEditor((s) => s.set);
  const L = layerById(doc, layer);
  const tip =
    mode === "explode"
      ? "평면 이름을 누르면 그 레이어 편집으로 · 요소를 두 번 누르면 그 자리로"
      : tool === "connect"
        ? pending
          ? "연결할 대상 요소를 클릭"
          : "연결 시작 요소를 클릭"
        : "팔레트에서 끌어다 놓기 · 휠 확대 · 빈 곳 드래그 이동";
  return (
    <div className="badge" id="badge">
      <span className="dot" style={{ background: layerColor(doc, layer) }} />
      <b id="badgeLayer">
        L{layerIndex(doc, layer)} · {L?.name}
      </b>
      {mode === "edit" && (
        <label>
          <input type="checkbox" id="ghostChk" checked={ghost} onChange={(e) => set({ ghost: e.target.checked })} />
          아래 레이어 비추기
        </label>
      )}
      <span className="tip">{tip}</span>
    </div>
  );
}
