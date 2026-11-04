/**
 * 고정 폭 카드에 맞춰 글자를 자른다. 한글(완성형·자모) 1자 = 폭 1, 그 밖 = 0.58 로 어림.
 * max 를 넘으면 잘라서 말줄임표.
 */
export function clipText(s: string, max: number): string {
  let w = 0;
  let out = "";
  for (const ch of s) {
    w += /[ㄱ-힝]/.test(ch) ? 1 : 0.58;
    if (w > max) return out + "…";
    out += ch;
  }
  return out;
}
