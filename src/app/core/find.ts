// 요소 찾기 — 이름·설명·ID·속성·접속 주소로. 전부 순수 함수.

import { attrsOf } from "./attrs";
import { endpointsOf } from "./endpoints";
import { box } from "./geometry";
import { layerIndex } from "./query";
import type { ArchyDoc } from "./types";
import type { View } from "./viewport";

export interface FindHit {
  id: string;
  layer: string;
  name: string;
  /** 이름이 아닌 곳에서 찾았으면 그 글자(예: "IP: 10.0.0.11") */
  via?: string;
  score: number;
}

const norm = (s: string) => s.normalize("NFC").toLowerCase();

/**
 * 공백으로 나눈 낱말이 모두 들어 있는 요소. 점수: 이름이 낱말로 시작 > 이름에 있음 > 설명·ID > 속성·접속.
 * 같은 점수면 아래 레이어 먼저, 이름순. 최대 limit 개.
 */
export function findNodes(doc: ArchyDoc, query: string, limit = 30): FindHit[] {
  const words = norm(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const out: FindHit[] = [];
  for (const n of doc.nodes) {
    const name = norm(n.name);
    const fields: { text: string; via?: string; weight: number }[] = [
      { text: name, weight: 3 },
      { text: norm(`${n.sub ?? ""} ${n.id}`), weight: 2 },
      ...attrsOf(n).map((a) => ({ text: norm(`${a.key} ${a.value}`), via: `${a.key}: ${a.value}`, weight: 1 })),
      ...endpointsOf(n).map((e) => ({ text: norm(`${e.kind} ${e.user ?? ""} ${e.host}`), via: `${e.kind.toUpperCase()} ${e.host}`, weight: 1 })),
    ];
    let score = 0;
    let via: string | undefined;
    let all = true;
    for (const w of words) {
      const f = fields.find((x) => x.text.includes(w));
      if (!f) {
        all = false;
        break;
      }
      score += f.weight + (f.weight === 3 && name.startsWith(w) ? 1 : 0);
      if (f.weight === 1 && !via) via = f.via;
    }
    if (all) out.push({ id: n.id, layer: n.layer, name: n.name, via, score });
  }
  return out
    .sort((a, b) => b.score - a.score || layerIndex(doc, a.layer) - layerIndex(doc, b.layer) || a.name.localeCompare(b.name))
    .slice(0, limit);
}

/** 요소가 화면 가운데에 오도록(배율은 그대로, 너무 작으면 1 로) */
export function centerOn(doc: ArchyDoc, id: string, view: View, stage: { w: number; h: number }): View {
  const n = doc.nodes.find((m) => m.id === id);
  if (!n) return view;
  const b = box(n);
  const k = view.k < 0.6 ? 1 : view.k;
  return { ...view, k, x: Math.round(stage.w / 2 - b.cx * k), y: Math.round(stage.h / 2 - b.cy * k) };
}

/** 키보드 Tab — 이 레이어의 요소를 읽는 순서(위 → 아래 줄, 줄 안에서 왼 → 오른쪽)로 다음·이전. 고른 게 없으면 처음·끝 */
export function stepNode(doc: ArchyDoc, layer: string, cur: string | null, d: 1 | -1): string | null {
  const ns = doc.nodes
    .filter((n) => n.layer === layer)
    .map((n) => ({ id: n.id, b: box(n) }))
    .sort((a, b) => Math.round(a.b.y0 / 40) - Math.round(b.b.y0 / 40) || a.b.x0 - b.b.x0);
  if (!ns.length) return null;
  const i = ns.findIndex((n) => n.id === cur);
  if (i < 0) return (d > 0 ? ns[0] : ns[ns.length - 1]).id;
  return ns[(i + d + ns.length) % ns.length].id;
}
