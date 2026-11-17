// 예제 페이지용 정적 그림 — 문서를 레이어마다 한 판씩 위(맨 위 레이어)→아래로 쌓은 인라인 SVG.
// 빌드 때 순수 문자열로 만든다(DOM·스크립트 없음, CSP 그대로). 앱 렌더러와 같을 필요는 없고, 무엇이 어디 있는지만 보이면 된다.

import type { ArchyDoc, ArchyNode, LayerKind } from "../core/types";

const W = 1180, H = 660;
const CARD_W = 128, CARD_H = 52;
export const LAYER_COLOR: Record<LayerKind, string> = { site: "#c2862a", infra: "#2f7de1", virtual: "#8b5cf6", service: "#119e7a", custom: "#64748b" };
const DASHED = new Set(["zoneDashed", "cluster"]);

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const isGroup = (n: ArchyNode) => n.w !== undefined && n.h !== undefined;
const center = (n: ArchyNode): [number, number] => (isGroup(n) ? [n.x + n.w! / 2, n.y + n.h! / 2] : [n.x, n.y]);
const clip = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1)}…` : s);

/** 한 레이어 판 */
function panel(doc: ArchyDoc, layerId: string): string {
  const layer = doc.layers.find((l) => l.id === layerId)!;
  const color = LAYER_COLOR[layer.kind] ?? LAYER_COLOR.custom;
  const nodes = doc.nodes.filter((n) => n.layer === layerId);
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const out: string[] = [`<rect x="0" y="0" width="${W}" height="${H}" rx="18" fill="#ffffff" stroke="${color}" stroke-width="3"/>`];
  for (const g of nodes.filter(isGroup))
    out.push(
      `<rect x="${g.x}" y="${g.y}" width="${g.w}" height="${g.h}" rx="10" fill="${color}" fill-opacity="0.06" stroke="${color}" stroke-width="2"${DASHED.has(g.type) ? ' stroke-dasharray="10 7"' : ""}/>`,
      `<text x="${g.x + 14}" y="${g.y + 28}" font-size="20" font-weight="700" fill="${color}">${esc(clip(g.name, 40))}</text>`,
    );
  for (const e of doc.edges) {
    const a = byId.get(e.from), b = byId.get(e.to);
    if (!a || !b) continue;
    const [x1, y1] = center(a), [x2, y2] = center(b);
    out.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#8892a5" stroke-width="2.5"${e.kind === "logical" ? ' stroke-dasharray="8 6"' : ""}/>`);
  }
  for (const c of nodes.filter((n) => !isGroup(n))) {
    out.push(
      `<rect x="${c.x - CARD_W / 2}" y="${c.y - CARD_H / 2}" width="${CARD_W}" height="${CARD_H}" rx="9" fill="#ffffff" stroke="${color}" stroke-width="2"/>`,
      `<text x="${c.x}" y="${c.y + (c.sub ? -3 : 6)}" font-size="17" font-weight="700" text-anchor="middle" fill="#1b2130">${esc(clip(c.name, 14))}</text>`,
    );
    if (c.sub) out.push(`<text x="${c.x}" y="${c.y + 17}" font-size="13" text-anchor="middle" fill="#6a7284">${esc(clip(c.sub, 18))}</text>`);
  }
  return out.join("");
}

/** 레이어 판들을 위 레이어부터 세로로. 판 사이에 레이어 이름 띠. */
export function previewSvg(doc: ArchyDoc, label: string): string {
  const BAND = 56, GAP = 24;
  const layers = [...doc.layers].reverse();
  const total = layers.length * (BAND + H) + (layers.length - 1) * GAP;
  const parts = layers.map((l, i) => {
    const y = i * (BAND + H + GAP);
    const color = LAYER_COLOR[l.kind] ?? LAYER_COLOR.custom;
    return (
      `<g transform="translate(0 ${y})"><circle cx="16" cy="26" r="9" fill="${color}"/>` +
      `<text x="36" y="34" font-size="24" font-weight="700" fill="#1b2130">${esc(`L${doc.layers.indexOf(l)} · ${l.name}`)}</text></g>` +
      `<g transform="translate(0 ${y + BAND})">${panel(doc, l.id)}</g>`
    );
  });
  return `<svg class="preview" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${total}" role="img" aria-label="${esc(label)}" font-family="Pretendard, 'Malgun Gothic', system-ui, sans-serif">${parts.join("")}</svg>`;
}
