import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Rich } from "./Rich";

const W = 280;

/**
 * 숨겨 둔 설명 — 작은 ? 에 올리거나(포커스·누르기) 하면 말풍선. 화면에 늘 설명을 깔지 않기 위한 공용 모양.
 * 말풍선은 body 에 띄워(fixed) 스크롤 칸·좁은 팔레트에 잘리지 않는다. text 는 사전 문자열(Rich 표식 가능).
 */
export function Hint({ text, id }: { text: string; id?: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number; up: boolean } | null>(null);
  const show = () => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const up = r.top > window.innerHeight * 0.6;
    const x = Math.max(8, Math.min(window.innerWidth - W - 8, r.left + r.width / 2 - W / 2));
    setPos({ x, y: up ? window.innerHeight - r.top + 6 : r.bottom + 6, up });
  };
  const hide = () => setPos(null);
  // 화면 읽기용 이름은 표식을 뗀 글
  const plain = text.replace(/\*\*|`|\[\[|\]\]/g, "");
  return (
    <>
      <button
        type="button"
        ref={ref}
        id={id}
        className="hint"
        aria-label={plain}
        aria-expanded={!!pos}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        onClick={(e) => {
          e.stopPropagation();
          if (pos) hide();
          else show();
        }}
      >
        ?
      </button>
      {pos &&
        createPortal(
          <div className="hintpop" role="tooltip" style={pos.up ? { left: pos.x, bottom: pos.y, width: W } : { left: pos.x, top: pos.y, width: W }}>
            <Rich text={text} />
          </div>,
          document.body,
        )}
    </>
  );
}
