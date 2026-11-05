// 내보낸 SVG 문자열 다듬기 — 다른 프로그램(파워포인트 등)이 CSS 변수를 모르므로 실제 값으로 바꾼다. 순수 함수.

/** var(--x) / var(--x, fallback) → lookup 값(없으면 fallback, 그것도 없으면 그대로) */
export function resolveCssVars(text: string, lookup: (name: string) => string | undefined): string {
  return text.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^()]*?))?\s*\)/g, (whole, name: string, fallback?: string) => {
    const v = lookup(name)?.trim();
    return v || fallback?.trim() || whole;
  });
}

/** 문자열 안의 url(#id) · href="#id" 로 가리키는 id 들 */
export function referencedIds(text: string): string[] {
  const ids = new Set<string>();
  for (const m of text.matchAll(/url\(\s*["']?#([\w-]+)["']?\s*\)/g)) ids.add(m[1]);
  for (const m of text.matchAll(/href="#([\w-]+)"/g)) ids.add(m[1]);
  return [...ids];
}
