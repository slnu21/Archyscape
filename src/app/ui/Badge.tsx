import { useMemo } from "react";
import { drifts } from "../core/drift";
import { layerById, layerIndex } from "../core/query";
import { tr } from "../i18n";
import { refLayerOf, useEditor } from "../store/editor";
import { layerColor } from "./theme";
import { chooseAttrMode, chooseFollowDot, useSession } from "./session";
import { Hint } from "./Hint";
import type { AttrMode } from "../core/attrs";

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
  const attrMode = useSession((s) => s.attrMode);
  const pinned = useSession((s) => s.panelPinned);
  const layerPanel = useEditor((s) => s.layerPanel);
  const followDot = useSession((s) => s.followDot);
  // 패널이 닫혀 있어도 어긋난 요소가 있으면 보이게
  const drifted = useMemo(() => (mode === "edit" && !pinned ? drifts(doc, layer).length : 0), [doc, layer, mode, pinned]);
  const L = layerById(doc, layer);
  const li = layerIndex(doc, layer);
  const t = tr().badge;
  const tip =
    mode === "explode"
      ? t.explodeTip
      : tool === "connect"
        ? pending
          ? t.connectTo
          : t.connectFrom
        : ref && layerIndex(doc, ref) < li
          ? t.anchorTip
          : t.idleTip;
  // 선택 값: "off" = 끔, "" = 바로 아래(자동), 그 밖 = 레이어 id
  const value = !ghost ? "off" : refLayer && refLayer !== layer && layerById(doc, refLayer) ? refLayer : "";
  return (
    <div className="badge" id="badge">
      <span className="dot" style={{ background: layerColor(doc, layer) }} />
      <b id="badgeLayer">
        L{li} · {L?.name}
      </b>
      {mode === "edit" && !pinned && (
        <button
          id="bLayerSet"
          className={`lset ${layerPanel ? "on" : ""} ${drifted ? "warn" : ""}`}
          title={drifted ? `${t.layerSet} · ${tr().panel.driftLayer} ${tr().panel.driftCount(drifted)}` : t.layerSet}
          aria-label={t.layerSet}
          aria-pressed={layerPanel}
          onClick={() => set({ layerPanel: !layerPanel })}
        >
          {/* 숫자만으로는 무엇인지 몰라서 글로 — 누르면 레이어 설정에 어긋난 요소 목록 */}
          ⚙{drifted > 0 && <span> {t.driftBadge(drifted)}</span>}
        </button>
      )}
      {mode === "edit" && (
        <label title={t.refTip}>
          {t.ref}
          <select
            id="refSel"
            value={value}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "off") set({ ghost: false });
              else set({ ghost: true, refLayer: v || null });
            }}
          >
            <option value="">{t.below(li)}</option>
            {doc.layers.map((x, i) =>
              x.id === layer ? null : (
                <option key={x.id} value={x.id}>
                  L{i} · {x.name}
                </option>
              ),
            )}
            <option value="off">{t.off}</option>
          </select>
        </label>
      )}
      {mode === "edit" && (
        <label title={tr().attrs.modeTip}>
          {tr().attrs.mode}
          <select id="attrMode" value={attrMode} onChange={(e) => void chooseAttrMode(e.target.value as AttrMode)}>
            <option value="hover">{tr().attrs.modeHover}</option>
            <option value="always">{tr().attrs.modeAlways}</option>
          </select>
        </label>
      )}
      {mode === "explode" && doc.scenarios.length > 0 && (
        <label title={t.followTip}>
          {/* 누른 뒤 포커스를 놓는다 — Space(재생)·E 같은 단축키가 체크 상자로 가지 않게 */}
          <input id="followDot" type="checkbox" checked={followDot} onChange={(e) => (void chooseFollowDot(e.target.checked), e.currentTarget.blur())} />
          {t.follow}
        </label>
      )}
      {/* 지금 해야 할 일(연결 중)만 글로 — 나머지 안내는 ? 말풍선 */}
      {tool === "connect" && mode !== "explode" ? (
        <span className="tip" id="badgeTip" title={tip}>
          {tip}
        </span>
      ) : (
        <span className="tipi">
          <Hint id="badgeTip" text={tip} />
        </span>
      )}
    </div>
  );
}
