import { layerById, layerIndex } from "../core/query";
import { refLayerOf, useEditor } from "../store/editor";
import { layerColor } from "./theme";

/** 캔버스 좌상단: 현재 레이어 · 비춰 볼 참조 레이어 · 도움말 */
export function Badge() {
  const doc = useEditor((s) => s.doc);
  const layer = useEditor((s) => s.layer);
  const mode = useEditor((s) => s.mode);
  const tool = useEditor((s) => s.tool);
  const pending = useEditor((s) => s.pending);
  const ghost = useEditor((s) => s.ghost);
  const refLayer = useEditor((s) => s.refLayer);
  const ref = useEditor(refLayerOf);
  const set = useEditor((s) => s.set);
  const L = layerById(doc, layer);
  const li = layerIndex(doc, layer);
  const tip =
    mode === "explode"
      ? "평면 이름을 누르면 그 레이어 편집으로 · 요소를 두 번 누르면 그 자리로"
      : tool === "connect"
        ? pending
          ? "연결할 대상 요소를 클릭"
          : "연결 시작 요소를 클릭"
        : ref && layerIndex(doc, ref) < li
          ? "아래 요소 위에 놓으면 맞춰지고 관계가 생겨요 · Shift = 자유 배치 · Alt = 들여다보기"
          : "팔레트에서 끌어다 놓기 · 휠 확대 · 빈 곳 드래그 이동";
  // 선택 값: "off" = 끔, "" = 바로 아래(자동), 그 밖 = 레이어 id
  const value = !ghost ? "off" : refLayer && refLayer !== layer && layerById(doc, refLayer) ? refLayer : "";
  return (
    <div className="badge" id="badge">
      <span className="dot" style={{ background: layerColor(doc, layer) }} />
      <b id="badgeLayer">
        L{li} · {L?.name}
      </b>
      {mode === "edit" && (
        <label title="편집 중인 레이어 밑에 흐리게 비춰 볼 레이어">
          비춰 보기
          <select
            id="refSel"
            value={value}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "off") set({ ghost: false });
              else set({ ghost: true, refLayer: v || null });
            }}
          >
            <option value="">{li > 0 ? `바로 아래(L${li - 1})` : "바로 아래(없음)"}</option>
            {doc.layers.map((x, i) =>
              x.id === layer ? null : (
                <option key={x.id} value={x.id}>
                  L{i} · {x.name}
                </option>
              ),
            )}
            <option value="off">끄기</option>
          </select>
        </label>
      )}
      <span className="tip">{tip}</span>
    </div>
  );
}
