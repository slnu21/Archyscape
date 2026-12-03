// 직접 그린 24px 아이콘 세트(1.7 선, currentColor). 벤더 아이콘은 넣지 않는다 — 라이선스.
// 정적 문자열이라 innerHTML 로 한 번 심는다(외부 입력 아님).

const SYMBOLS = `
<symbol id="i-zone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="5" width="18" height="14" rx="2"/></symbol>
<symbol id="i-zoneDashed" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-dasharray="3 2.4"><rect x="3" y="5" width="18" height="14" rx="2"/></symbol>
<symbol id="i-note" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="M5 3h10l4 4v14H5z M15 3v4h4 M8 12h8 M8 16h5"/></symbol>
<symbol id="i-link" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M6.5 17.5L17.5 6.5"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="5" r="2"/></symbol>
<symbol id="i-cursor" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M5 3l14 8-6 1.5L10 19z"/></symbol>
<symbol id="i-router" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M7 10h9.5l-2.5-2.5 M17 14H7.5l2.5 2.5"/></symbol>
<symbol id="i-switch" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="2" y="7.5" width="20" height="9" rx="2"/><path d="M6 12h.01 M9.3 12h.01 M12.6 12h.01 M15.9 12h.01 M19 12h.01" stroke-width="2.4"/></symbol>
<symbol id="i-firewall" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="M3 9.7h18 M3 14.3h18 M9 5v4.7 M15 5v4.7 M12 9.7v4.6 M7 14.3V19 M17 14.3V19"/></symbol>
<symbol id="i-ap" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4.5 9.5a11 11 0 0 1 15 0 M7.8 12.8a6.3 6.3 0 0 1 8.4 0"/><circle cx="12" cy="16.2" r="1.3" fill="currentColor"/><path d="M12 17.5V21"/></symbol>
<symbol id="i-server" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="4" y="3.5" width="16" height="7" rx="1.6"/><rect x="4" y="13.5" width="16" height="7" rx="1.6"/><path d="M7.5 7h.01 M7.5 17h.01" stroke-width="2.4"/><path d="M11 7h5.5 M11 17h5.5"/></symbol>
<symbol id="i-rack" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="5" y="2.5" width="14" height="19" rx="1.5"/><path d="M5 7.5h14 M5 12h14 M5 16.5h14 M8 5h.01 M8 9.8h.01 M8 14.3h.01"/></symbol>
<symbol id="i-storage" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="10.5" cy="12" r="4.8"/><circle cx="10.5" cy="12" r="1.1" fill="currentColor"/><path d="M17.5 7.5v9"/></symbol>
<symbol id="i-ups" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="7" width="16.5" height="10" rx="2"/><path d="M19 10.5h2.2v3H19"/><path d="M11.5 9l-2.5 3.2h3.5L10 15.5"/></symbol>
<symbol id="i-workstation" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="3" y="4" width="18" height="12" rx="1.6"/><path d="M8.5 20h7 M12 16v4"/></symbol>
<symbol id="i-cluster" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="3" width="8" height="8" rx="1.6"/><rect x="13" y="3" width="8" height="8" rx="1.6"/><rect x="3" y="13" width="8" height="8" rx="1.6"/><rect x="13" y="13" width="8" height="8" rx="1.6" stroke-dasharray="2.5 2"/></symbol>
<symbol id="i-vm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="4" width="18" height="16" rx="2.2" stroke-dasharray="3.2 2.2"/><rect x="7.5" y="8.5" width="9" height="7" rx="1.2"/></symbol>
<symbol id="i-vswitch" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="2" y="7.5" width="20" height="9" rx="2" stroke-dasharray="3 2.2"/><path d="M6.5 12h.01 M10 12h.01 M13.5 12h.01 M17 12h.01" stroke-width="2.4"/></symbol>
<symbol id="i-container" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z M4 7.5l8 4.5 8-4.5 M12 12v9"/></symbol>
<symbol id="i-service" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M12 2.8l8 4.6v9.2l-8 4.6-8-4.6V7.4z"/><circle cx="12" cy="12" r="3.2"/></symbol>
<symbol id="i-web" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><ellipse cx="12" cy="12" rx="4" ry="9"/></symbol>
<symbol id="i-db" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/><path d="M4.5 5.5v13c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8v-13 M4.5 12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8"/></symbol>
<symbol id="i-queue" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="2.5" y="7" width="4.5" height="10" rx="1"/><rect x="9.75" y="7" width="4.5" height="10" rx="1"/><rect x="17" y="7" width="4.5" height="10" rx="1" stroke-dasharray="2 1.8"/></symbol>
<symbol id="i-user" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4.5 21c0-4.2 3.4-7 7.5-7s7.5 2.8 7.5 7"/></symbol>
<symbol id="i-generic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/></symbol>
<symbol id="i-chip" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="6" y="6" width="12" height="12" rx="1.6"/><rect x="9.5" y="9.5" width="5" height="5" rx=".8"/><path d="M9 3v3 M15 3v3 M9 18v3 M15 18v3 M3 9h3 M3 15h3 M18 9h3 M18 15h3"/></symbol>
<symbol id="i-camera" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7.5l13 3.5-1.6 5L2.5 12z M16 11l4.5-1.5 M14.4 16l1.6 4.5H20"/><circle cx="7" cy="10.5" r="1.1" fill="currentColor"/></symbol>
<symbol id="i-printer" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M7 9V3.5h10V9"/><rect x="3" y="9" width="18" height="8" rx="1.8"/><path d="M7 14h10v6.5H7z"/></symbol>
<symbol id="i-phone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="6.5" y="2.5" width="11" height="19" rx="2.2"/><path d="M10.5 18.5h3"/></symbol>
<symbol id="i-cloud" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M7 18.5h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.6 4.5 4.5 0 0 0 7 18.5z"/></symbol>
<symbol id="i-key" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="12" r="4.2"/><path d="M12.2 12H21 M18 12v3.5 M21 12v2.5"/></symbol>
<pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="var(--grid)"/></pattern>
<marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--l-service)"/></marker>
<marker id="arrWarn" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--warn)"/></marker>
<marker id="arrHot" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--pulse)"/></marker>
`;

const symbolCache = new Map<string, string | undefined>();
/** 아이콘 하나의 <symbol> 마크업 — 문자열로 만드는 그림(계층도)이 쓴 것만 담는다 */
export function iconSymbol(name: string): string | undefined {
  if (!symbolCache.has(name)) symbolCache.set(name, SYMBOLS.match(new RegExp(`<symbol id="i-${name.replace(/[^\w-]/g, "")}"[\\s\\S]*?</symbol>`))?.[0]);
  return symbolCache.get(name);
}

export function IconSprite() {
  return <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true" dangerouslySetInnerHTML={{ __html: `<defs>${SYMBOLS}</defs>` }} />;
}

/** glyph(1–2자)가 있으면 아이콘 대신 글자 — 사용자 개체 */
export function Icon({ name, size = 20, glyph }: { name: string; size?: number; glyph?: string }) {
  return (
    <svg width={size} height={size} aria-hidden="true">
      {glyph ? (
        <text className="glyph" x={size / 2} y={size / 2} fontSize={size * (glyph.length > 1 ? 0.5 : 0.68)}>
          {glyph}
        </text>
      ) : (
        <use href={`#i-${name}`} />
      )}
    </svg>
  );
}

export function Logo({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 15.5l9-4.5-9-4.5-9 4.5z" stroke="var(--l-site)" />
      <path d="M12 12.5l9-4.5-9-4.5-9 4.5z" stroke="var(--l-infra)" fill="var(--panel)" />
      <path d="M3 14.5l9 4.5 9-4.5" stroke="var(--l-service)" />
    </svg>
  );
}
