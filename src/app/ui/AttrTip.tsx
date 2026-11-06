import { attrsOf, tipAttrs } from "../core/attrs";
import { nodeById } from "../core/query";
import type { ArchyDoc } from "../core/types";

/** 마우스를 올린 요소의 속성 — 화면 좌표(fixed). 속성이 없으면 안 그린다. */
export function AttrTip({ doc, id, x, y }: { doc: ArchyDoc; id: string; x: number; y: number }) {
  const n = nodeById(doc, id);
  const list = n ? tipAttrs(n) : [];
  if (!n || !list.length) return null;
  return (
    <div className="attrtip" id="attrTip" style={{ left: x, top: y }}>
      <b>{n.name}</b>
      <table>
        <tbody>
          {list.map((a, i) => (
            <tr key={i} className={a.pin ? "pin" : ""}>
              <th>{a.key}</th>
              <td>{a.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** 요소 위에 올린 마우스 → 툴팁 자리. 끄는 중엔 숨긴다. */
export function hoverTarget(ev: React.PointerEvent, doc: ArchyDoc): { id: string; x: number; y: number } | null {
  const g = (ev.target as Element).closest?.("[data-id]");
  const id = g?.getAttribute("data-id");
  if (!g || !id || !attrsOf(nodeById(doc, id) ?? {}).length) return null;
  const r = g.getBoundingClientRect();
  return { id, x: Math.round(r.left), y: Math.round(r.bottom + 6) };
}