// 사전 문자열 안의 간단한 표식 — **굵게** · `코드` · [[키]] — 을 조각으로 나눈다. 순수 함수.

export interface RichPart {
  kind: "text" | "b" | "code" | "kbd";
  text: string;
}

const MARK = /\*\*(.+?)\*\*|`(.+?)`|\[\[(.+?)\]\]/g;

export function richParts(s: string): RichPart[] {
  const out: RichPart[] = [];
  let last = 0;
  for (const m of s.matchAll(MARK)) {
    if (m.index! > last) out.push({ kind: "text", text: s.slice(last, m.index) });
    out.push(m[1] !== undefined ? { kind: "b", text: m[1] } : m[2] !== undefined ? { kind: "code", text: m[2] } : { kind: "kbd", text: m[3] });
    last = m.index! + m[0].length;
  }
  if (last < s.length) out.push({ kind: "text", text: s.slice(last) });
  return out;
}

/** 표식을 걷어 낸 평문 — 툴팁·검사용 */
export const richPlain = (s: string) => richParts(s).map((p) => p.text).join("");
