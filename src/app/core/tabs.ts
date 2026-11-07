// 탭 목록 규칙 — 순서·부모(상세 파일을 연 탭)·닫기. 순수 함수. ADR 0003.

export interface TabInfo {
  id: string;
  /** 이 탭을 연 탭(상세 파일 ↗) — 경로 표시·Alt+← */
  parent: string | null;
}

/** 맨 위 탭에서 이 탭까지(경로 표시). 부모가 닫혔거나 순환이면 거기서 멈춘다 */
export function crumbs(tabs: TabInfo[], id: string): string[] {
  const by = new Map(tabs.map((t) => [t.id, t]));
  const out: string[] = [];
  for (let c: string | null = id; c && by.has(c) && !out.includes(c); c = by.get(c)!.parent) out.unshift(c);
  return out;
}

/** 새 탭은 부모 탭(과 그 자손) 바로 뒤에 — 없으면 맨 뒤 */
export function insertTab(tabs: TabInfo[], tab: TabInfo): TabInfo[] {
  const p = tab.parent ? tabs.findIndex((t) => t.id === tab.parent) : -1;
  if (p < 0) return [...tabs, tab];
  let i = p + 1;
  while (i < tabs.length && crumbs(tabs, tabs[i].id).includes(tab.parent!)) i++;
  return [...tabs.slice(0, i), tab, ...tabs.slice(i)];
}

/** 탭 닫기 — 자식은 할아버지를 부모로. 지금 탭을 닫으면 부모 → 오른쪽 → 왼쪽 탭으로 */
export function closeTabInfo(tabs: TabInfo[], id: string, active: string): { tabs: TabInfo[]; active: string } {
  const i = tabs.findIndex((t) => t.id === id);
  if (i < 0 || tabs.length <= 1) return { tabs, active };
  const gone = tabs[i];
  const rest = tabs.filter((t) => t.id !== id).map((t) => (t.parent === id ? { ...t, parent: gone.parent } : t));
  if (active !== id) return { tabs: rest, active };
  const next = (gone.parent && rest.find((t) => t.id === gone.parent)) || rest[i] || rest[i - 1];
  return { tabs: rest, active: next.id };
}

/** Ctrl+Tab — 다음(끝이면 처음) */
export function nextTab(tabs: TabInfo[], active: string, d: 1 | -1 = 1): string {
  const i = tabs.findIndex((t) => t.id === active);
  return tabs[(i + d + tabs.length) % tabs.length]?.id ?? active;
}

/** 탭 끌어 옮기기 — id 탭을 to 자리로(범위 밖이면 끝) */
export function moveTab(tabs: TabInfo[], id: string, to: number): TabInfo[] {
  const i = tabs.findIndex((t) => t.id === id);
  if (i < 0) return tabs;
  const rest = tabs.filter((t) => t.id !== id);
  const at = Math.max(0, Math.min(rest.length, to));
  if (at === i) return tabs;
  return [...rest.slice(0, at), tabs[i], ...rest.slice(at)];
}
