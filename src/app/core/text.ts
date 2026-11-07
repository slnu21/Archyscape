/**
 * 카드 칸 폭(px)에 맞춰 글자를 자른다 — 넘으면 말줄임표. 글꼴을 재지 않고 글자 종류별 폭(글자 크기 배수)으로 어림한다
 * (맑은 고딕·Pretendard 굵게 기준, 넉넉히). 앱·내보낸 이미지·뷰어가 같은 그림을 쓰므로 DOM 없이 계산한다.
 */
export function charEm(ch: string): number {
  if (/[ㄱ-힝一-鿿]/.test(ch)) return 1; // 한글·한자(작게 볼 때 글꼴 힌팅으로 조금 넓어진다)
  if (/[ .,:;'|!il·]/.test(ch)) return 0.3;
  if (/[A-Z0-9MWmw@%&#]/.test(ch)) return 0.68;
  return 0.56;
}

export function clipPx(s: string, maxPx: number, fontPx: number): string {
  const ell = 0.95 * fontPx; // "…" 자리
  let w = 0;
  let out = "";
  for (const ch of s) {
    w += charEm(ch) * fontPx;
    if (w > maxPx) {
      // 말줄임표가 들어갈 자리까지 덜어 낸다
      let o = [...out];
      let ow = o.reduce((a, c) => a + charEm(c) * fontPx, 0);
      while (o.length && ow + ell > maxPx) ow -= charEm(o.pop()!) * fontPx;
      return o.join("").trimEnd() + "…";
    }
    out += ch;
  }
  return out;
}
