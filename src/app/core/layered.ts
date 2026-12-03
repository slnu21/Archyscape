// 평면 계층도(적층형) — 레이어를 아래→위 가로 띠로 쌓고, 아래 상자가 그 위에 얹힌 것들을 받치는 너비로 그린다. 순수 함수.
// 배치(layoutLayered) → 평면 그림 모델(Figure) → SVG 문자열(figureSvg). 새 그림 스타일은 Figure 를 만드는 배치 함수만 더하면 된다.
// 계층도 좌표는 문서에 저장하지 않는다 — 늘 문서에서 다시 계산한다(모델이 먼저).
//
// 배치 규칙
// - 받침(놓인 자리) = drift.placementLink — 요소마다 아래 레이어로 가는 관계 하나(runs-on > located-in > uplink > uses > stored-on).
//   받침이 숨긴 레이어에 있으면 그 받침의 받침으로 내려간다.
// - 같은 레이어 그룹(구역·랙)의 자식은 그룹 상자 안에 나란히. 그룹에 받침이 없고 자식들이 다른 곳에 얹혀 있으면(클러스터 안 VM 이 호스트에)
//   그 그룹은 "테두리"로만 — 자식들을 다 그린 뒤 감싼다.
// - 좌우 순서 = 월드 좌표(x, 같으면 y, 같으면 id). 모든 레이어가 같은 좌표라 자리 감각이 그대로 이어진다.
// - 상자 너비 = max(글자에 필요한 폭, 얹힌 것들 너비 합). 남는 폭은 얹힌 것들에 똑같이 나눠 위·아래 가장자리를 맞춘다.
// - 레이어를 건너뛴 받침은 사이 띠를 비우고 점선으로 잇는다. 받침 말고 다른 레이어 간 관계는 점선(보조 관계).

import { linkKindLabel, tr } from "../i18n";
import { nodeInfo } from "./custom";
import { placementLink } from "./drift";
import { box, isGroup } from "./geometry";
import { layerIndex, nodeById } from "./query";
import { charEm, clipPx } from "./text";
import type { ArchyDoc, ArchyNode, LayerKind, Link, LinkKind, Pt } from "./types";

export interface LayeredOptions {
  /** 그릴 레이어 id — 없으면 전부 */
  layers?: string[];
  /** 보조 설명(sub) 줄 — 기본 켬 */
  sub?: boolean;
  /** 받침 말고 다른 레이어 간 관계를 점선 + 관계 이름으로 — 기본 끔(문서 첨부용은 깔끔하게) */
  secondary?: boolean;
  /** 맨 위 제목 — 기본 켬 */
  title?: boolean;
  /** 맨 아래 범례 — 기본 켬 */
  legend?: boolean;
}

export interface FigBand {
  layer: string;
  /** 문서 안 레이어 번호(L0…) */
  index: number;
  name: string;
  kind: LayerKind;
  y: number;
  h: number;
}

export interface FigBox {
  id: string;
  layer: string;
  kind: LayerKind;
  x: number;
  y: number;
  w: number;
  h: number;
  name: string;
  sub?: string;
  icon: string;
  glyph?: string;
  group: boolean;
  dashed: boolean;
  /** 받침 없는 그룹 — 다른 곳에 얹힌 자식들을 감싸는 테두리만(속은 비움, 선 모양은 종류대로) */
  frame: boolean;
  /** 이름을 위쪽 머리에(안에 자식이 있는 그룹·테두리) — 아니면 가운데 */
  header: boolean;
}

/** 레이어를 건너뛴 받침 — 사이 띠의 옅은 빈 칸(from 이 to 에 얹혀 있다) */
export interface FigSlot {
  from: string;
  to: string;
  /** 얹힌 요소(from) 레이어 종류 — 색 */
  kind: LayerKind;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** 보조 관계 선(옵션) — 받침이 아닌 레이어 간 관계 */
export interface FigWire {
  kind: LinkKind;
  from: string;
  to: string;
  pts: Pt[];
}

export interface Figure {
  w: number;
  h: number;
  title?: string;
  bands: FigBand[];
  /** 그리는 순서(테두리 → 바깥 → 안) */
  boxes: FigBox[];
  slots: FigSlot[];
  wires: FigWire[];
  legend: boolean;
}

export const MARGIN = 24;
export const LABEL_W = 140;
/** 나란한 상자 사이 */
export const GAP = 6;
/** 받침 나무(뿌리)끼리 */
export const ROOT_GAP = 18;
/** 띠 사이 */
export const BAND_GAP = 10;
/** 그룹·테두리 머리 높이 */
export const HEAD = 28;
export const PAD = 8;
export const CARD_H = 38;
export const CARD_H_SUB = 52;
export const MIN_W = 112;
export const MAX_W = 240;
export const NAME_PX = 12.5;
export const SUB_PX = 11;
export const ICON = 16;
/** 보조 관계 선 위 관계 이름 */
const LABEL_PX = 10;
const TITLE_H = 38;
const LEGEND_H = 30;
const EMPTY_W = 420;

export const textW = (s: string, px: number) => [...s].reduce((a, ch) => a + charEm(ch) * px, 0);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** 그룹 안 자식이 이 폭을 넘으면 여러 줄로 */
export const ROW_MAX = 760;
/** 캔버스의 줄을 그대로 쓰는 최대 줄 수(넘으면 고른 격자) */
const MAX_WORLD_ROWS = 4;

interface Grid {
  rows: Item[][];
  cols: number;
  cell: number;
  /** 그룹 안 자식(머리 아래에 쌓음) — 아니면 그룹에 얹힌 것들(위 띠에서 쌓음) */
  inner: boolean;
}

/** 한 줄(또는 격자)로 놓이는 묶음 */
interface Seg {
  list: Item[];
  grid: Grid | null;
}

/** 부모 폭을 나누는 칸 — 기둥 하나, 또는 아래(안에 든 자식)·위(얹힌 것)가 함께 쓰는 칸 */
type Entry = { item: Item } | { below: Seg | null; above: Seg | null };

interface Item {
  n: ArchyNode;
  v: number;
  /** 배치 부모 — 같은 레이어 그룹(contain) 또는 받침 */
  parent: string | null;
  contain: boolean;
  /** 받침일 때 그 관계 */
  link?: Link;
  kids: Item[];
}

export function layoutLayered(doc: ArchyDoc, opts: LayeredOptions = {}): Figure {
  const o = { sub: true, secondary: false, title: true, legend: true, ...opts };
  const shown = doc.layers.filter((L) => !o.layers || o.layers.includes(L.id));
  const vOf = new Map(shown.map((L, i) => [L.id, i]));
  const nodes = doc.nodes.filter((n) => vOf.has(n.layer));
  const byId = new Map(nodes.map((n) => [n.id, n]));

  // 받침 — 숨긴 레이어면 그 받침의 받침으로
  const anchorMemo = new Map<string, { id: string; link: Link } | null>();
  const anchorOf = (n: ArchyNode): { id: string; link: Link } | null => {
    if (anchorMemo.has(n.id)) return anchorMemo.get(n.id)!;
    let cur = n, first: Link | undefined, res: { id: string; link: Link } | null = null;
    const seen = new Set<string>([n.id]);
    for (;;) {
      const l = placementLink(doc, cur.id);
      const t = l && nodeById(doc, l.to);
      if (!l || !t || seen.has(t.id)) break;
      first ??= l;
      seen.add(t.id);
      if (byId.has(t.id)) {
        res = { id: t.id, link: first };
        break;
      }
      cur = t;
    }
    anchorMemo.set(n.id, res);
    return res;
  };

  const childrenOf = new Map<string, ArchyNode[]>();
  for (const n of nodes) if (n.parent && byId.has(n.parent)) childrenOf.set(n.parent, [...(childrenOf.get(n.parent) ?? []), n]);
  const ridden = new Set<string>();
  for (const n of nodes) {
    const a = anchorOf(n);
    if (a) ridden.add(a.id);
  }
  // 테두리: 받침도 얹힌 것도 없는 그룹인데, 자식이 다른 곳에 얹혀 있다
  const frameMemo = new Map<string, boolean>();
  const isFrame = (n: ArchyNode): boolean => {
    if (frameMemo.has(n.id)) return frameMemo.get(n.id)!;
    frameMemo.set(n.id, false); // 순환 방지
    const f = isGroup(n) && !anchorOf(n) && !ridden.has(n.id) && (childrenOf.get(n.id) ?? []).some((k) => !!anchorOf(k) || isFrame(k));
    frameMemo.set(n.id, f);
    return f;
  };

  const items = new Map<string, Item>();
  for (const n of nodes) {
    if (isFrame(n)) continue;
    const p = n.parent ? byId.get(n.parent) : undefined;
    const a = anchorOf(n);
    const it: Item = p && !isFrame(p) ? { n, v: vOf.get(n.layer)!, parent: p.id, contain: true, kids: [] } : a ? { n, v: vOf.get(n.layer)!, parent: a.id, contain: false, link: a.link, kids: [] } : { n, v: vOf.get(n.layer)!, parent: null, contain: false, kids: [] };
    items.set(n.id, it);
  }
  // 받침이 테두리면(드묾) 뿌리로
  for (const it of items.values()) if (it.parent && !items.has(it.parent)) Object.assign(it, { parent: null, contain: false, link: undefined });
  const order = (a: Item, b: Item) => {
    const A = box(a.n), B = box(b.n);
    return A.cx - B.cx || A.cy - B.cy || cmp(a.n.id, b.n.id);
  };
  const roots: Item[] = [];
  for (const it of items.values()) (it.parent ? items.get(it.parent)!.kids : roots).push(it);
  // 테두리 식구는 붙여 둔다 — 월드 좌표에선 호스트 사이에 스위치가 끼어 있어도 클러스터 테두리가 남을 덮지 않게
  const frameAncestors = (n: ArchyNode): string[] => {
    const out: string[] = [];
    for (let p = n.parent ? byId.get(n.parent) : undefined; p && isFrame(p); p = p.parent ? byId.get(p.parent) : undefined) out.push(p.id);
    return out;
  };
  const tagMemo = new Map<string, string[]>();
  const tagsOf = (it: Item): string[] => {
    const hit = tagMemo.get(it.n.id);
    if (hit) return hit;
    const s = new Set(frameAncestors(it.n));
    for (const k of it.kids) for (const t of tagsOf(k)) s.add(t);
    const r = [...s].sort();
    tagMemo.set(it.n.id, r);
    return r;
  };
  const arrange = (list: Item[]) => {
    list.sort(order);
    const out: Item[] = [], done = new Set<Item>();
    for (const it of list) {
      if (done.has(it)) continue;
      out.push(it);
      done.add(it);
      for (const t of tagsOf(it))
        for (const o2 of list)
          if (!done.has(o2) && tagsOf(o2).includes(t)) {
            out.push(o2);
            done.add(o2);
          }
    }
    list.splice(0, list.length, ...out);
  };
  for (const it of items.values()) arrange(it.kids);
  arrange(roots);

  // 너비
  const minW = (n: ArchyNode): number => {
    const head = ICON + 6 + textW(n.name, NAME_PX);
    const sub = o.sub && n.sub && !isGroup(n) ? textW(n.sub, SUB_PX) : 0;
    return clamp(Math.max(head, sub) + 24, MIN_W, MAX_W);
  };
  const cardH = (n: ArchyNode) => (o.sub && n.sub && !isGroup(n) ? CARD_H_SUB : CARD_H);

  // 자리 나누기 — 안에 든 자식은 이 띠에, 얹힌 것은 위 띠에 그려진다.
  // 위에 얹힌 것이 있는 자식(기둥)은 저마다 칸 하나. 나머지 — 위가 빈 자식들과 이 요소에 바로 얹힌 것들 — 은
  // "함께 쓰는 칸" 하나에서 같은 폭을 위아래로 나눠 쓴다(전산실 안 복도 구역들 + 전산실에 얹힌 랙들).
  const hasUpper = (k: Item): boolean => k.kids.some((kk) => !kk.contain || hasUpper(kk));
  const entryMemo = new Map<string, Entry[]>();
  const entriesOf = (it: Item): Entry[] => {
    const hit = entryMemo.get(it.n.id);
    if (hit) return hit;
    const cols: Item[] = [], below: Item[] = [], above: Item[] = [];
    for (const k of it.kids) (k.contain ? (hasUpper(k) ? cols : below) : above).push(k);
    const seg = (list: Item[]): Seg | null => (list.length ? { list, grid: gridFor(it, list) } : null);
    // 순서는 kids 순서(월드 좌표 + 테두리 식구 붙이기) — 함께 쓰는 칸은 그 식구 중 맨 앞 자리에
    const at = (k: Item) => it.kids.indexOf(k);
    const out: (Entry & { i: number })[] = cols.map((item) => ({ item, i: at(item) }));
    if (below.length || above.length) out.push({ below: seg(below), above: seg(above), i: Math.min(...[...below, ...above].map(at)) });
    out.sort((a, b) => a.i - b.i);
    entryMemo.set(it.n.id, out);
    return out;
  };

  // 격자 — 묶음이 모두 얹힌 것 없는 요소인데 한 줄이 너무 길면 여러 줄로(랙 열·랙 안 장비).
  // 위에 얹힌 것이 있는 요소는 한 줄 그대로 — 둘째 줄에 놓이면 얹힌 것이 받침에 닿지 않는다.
  /** 격자에 든 요소의 줄 번호 */
  const rowOf = new Map<string, { i: number; n: number; inner: boolean }>();
  const gridFor = (it: Item, ks: Item[]): Grid | null => {
    let g: Grid | null = null;
    const leaves = ks.every((k) => !k.kids.length) && new Set(ks.map((k) => k.n.layer)).size === 1;
    // 안에 든 자식, 또는 구역·랙 같은 그룹에 얹힌 것들(그 자리 안에 여러 줄 = 뜻이 같다). 호스트 같은 카드 위는 한 줄.
    const inner = ks.every((k) => k.contain);
    const onArea = ks.every((k) => !k.contain) && isGroup(it.n);
    if (ks.length > 1 && leaves && (inner || onArea)) {
      const cell = Math.max(...ks.map((k) => minW(k.n)));
      const rowW = (n: number) => n * cell + GAP * (n - 1);
      if (rowW(ks.length) > ROW_MAX) {
        // 캔버스에서 이미 줄지어 놓였으면 그 줄(위→아래, 줄 안은 왼→오른)
        const byY = [...ks].sort((a, b) => box(a.n).cy - box(b.n).cy || order(a, b));
        const world: Item[][] = [];
        for (const k of byY) {
          const last = world[world.length - 1];
          if (last && Math.abs(box(k.n).cy - box(last[0].n).cy) < CARD_H / 2) last.push(k);
          else world.push([k]);
        }
        for (const r of world) r.sort(order);
        const cols = Math.max(...world.map((r) => r.length));
        if (world.length > 1 && world.length <= MAX_WORLD_ROWS && rowW(cols) <= ROW_MAX) g = { rows: world, cols, cell, inner };
        else {
          // 고른 격자 — 읽는 순서도 캔버스 줄 순서(위 줄 → 아래 줄, 줄 안은 왼→오른)
          const c = Math.max(1, Math.floor((ROW_MAX + GAP) / (cell + GAP)));
          const flat = world.flat();
          const rows: Item[][] = [];
          for (let i = 0; i < flat.length; i += c) rows.push(flat.slice(i, i + c));
          g = { rows, cols: c, cell, inner };
        }
        g.rows.forEach((r, i) => r.forEach((k) => rowOf.set(k.n.id, { i, n: g!.rows.length, inner })));
      }
    }
    return g;
  };
  /** 안에 든 자식의 격자(있으면) */
  const innerGrid = (it: Item): Grid | null => {
    for (const e of entriesOf(it)) if (!("item" in e) && e.below?.grid) return e.below.grid;
    return null;
  };
  /** 그룹 안쪽 여백 — 안에 든 자식이 있으면 */
  const inset = (it: Item) => (it.kids.some((k) => k.contain) ? PAD : 0);

  const wMemo = new Map<string, number>();
  const segW = (s: Seg | null) => (!s ? 0 : s.grid ? s.grid.cols * s.grid.cell + GAP * (s.grid.cols - 1) : s.list.reduce((a, k) => a + widthOf(k), 0) + GAP * (s.list.length - 1));
  const entryW = (e: Entry) => ("item" in e ? widthOf(e.item) : Math.max(segW(e.below), segW(e.above)));
  const widthOf = (it: Item): number => {
    const hit = wMemo.get(it.n.id);
    if (hit !== undefined) return hit;
    const es = entriesOf(it);
    const sum = es.length ? es.reduce((a, e) => a + entryW(e), 0) + GAP * (es.length - 1) + 2 * inset(it) : 0;
    const w = Math.max(minW(it.n), sum);
    wMemo.set(it.n.id, w);
    return w;
  };

  // 높이 — 띠 안에서 차지하는 높이(안에 든 자식 그룹 깊이만큼)
  const hMemo = new Map<string, number>();
  const innerH = (n: ArchyNode): number => {
    const hit = hMemo.get(n.id);
    if (hit !== undefined) return hit;
    let h: number;
    if (isFrame(n)) {
      const ks = (childrenOf.get(n.id) ?? []).filter((k) => items.has(k.id) || isFrame(k));
      h = ks.length ? HEAD + Math.max(...ks.map(innerH)) + PAD : CARD_H;
    } else {
      const it = items.get(n.id)!;
      const ks = it.kids.filter((k) => k.contain);
      const g = innerGrid(it);
      const row = ks.length ? Math.max(...ks.map((k) => innerH(k.n))) : 0;
      h = g?.inner ? HEAD + g.rows.length * row + GAP * (g.rows.length - 1) + PAD : ks.length ? HEAD + row + PAD : cardH(n);
    }
    hMemo.set(n.id, h);
    return h;
  };
  /** 감싼 테두리 수 */
  const frameDepth = (n: ArchyNode): number => {
    let d = 0;
    for (let p = n.parent ? byId.get(n.parent) : undefined; p && isFrame(p); p = p.parent ? byId.get(p.parent) : undefined) d++;
    return d;
  };
  for (const it of items.values()) entriesOf(it);
  const bandH = shown.map(() => CARD_H);
  for (const n of nodes) {
    const it = items.get(n.id);
    if (it?.contain) continue;
    const v = vOf.get(n.layer)!;
    const d = frameDepth(n);
    // 그룹에 얹혀 여러 줄로 쌓인 것은 줄 수만큼
    const r = rowOf.get(n.id);
    const own = r && !r.inner ? r.n * innerH(n) + GAP * (r.n - 1) : innerH(n);
    bandH[v] = Math.max(bandH[v], own + d * (HEAD + PAD));
  }

  // 띠 — 위 레이어가 위쪽
  const top0 = MARGIN + (o.title ? TITLE_H : 0);
  const bandY: number[] = [];
  let y = top0;
  for (let v = shown.length - 1; v >= 0; v--) {
    bandY[v] = y;
    y += bandH[v] + BAND_GAP;
  }
  const contentBottom = y - BAND_GAP;

  // 가로 배치 — 뿌리부터 차례로, 남는 폭은 묶음 안에서 똑같이
  const xs = new Map<string, { x: number; w: number }>();
  const place = (it: Item, x: number, w: number) => {
    xs.set(it.n.id, { x, w });
    const es = entriesOf(it);
    if (!es.length) return;
    const ins = inset(it);
    const need = es.reduce((a, e) => a + entryW(e), 0) + GAP * (es.length - 1);
    const extra = (w - 2 * ins - need) / es.length;
    let cx = x + ins;
    for (const e of es) {
      const ew = entryW(e) + extra;
      if ("item" in e) place(e.item, cx, ew);
      else {
        placeSeg(e.below, cx, ew);
        placeSeg(e.above, cx, ew);
      }
      cx += ew + GAP;
    }
  };
  /** 한 줄(또는 격자) — 남는 폭은 똑같이 */
  const placeSeg = (s: Seg | null, x: number, w: number) => {
    if (!s) return;
    const g = s.grid;
    if (g) {
      const cw = (w - GAP * (g.cols - 1)) / g.cols;
      for (const r of g.rows) r.forEach((k, i) => place(k, x + i * (cw + GAP), cw));
      return;
    }
    const extra = (w - segW(s)) / s.list.length;
    let cx = x;
    for (const k of s.list) {
      const kw = widthOf(k) + extra;
      place(k, cx, kw);
      cx += kw + GAP;
    }
  };
  let x = MARGIN + LABEL_W;
  for (const r of roots) {
    const w = widthOf(r);
    place(r, x, w);
    x += w + ROOT_GAP;
  }
  const contentRight = roots.length ? x - ROOT_GAP : MARGIN + LABEL_W + EMPTY_W;

  // 세로 — 띠 안 맨 위 요소는 띠 높이 전체, 그룹 안은 머리 아래, 테두리 안은 테두리 깊이만큼 안쪽
  const ys = new Map<string, { y: number; h: number }>();
  const setY = (it: Item, y0: number, y1: number) => {
    ys.set(it.n.id, { y: y0, h: y1 - y0 });
    const g = innerGrid(it);
    if (g) {
      const n = g.rows.length, top = y0 + HEAD, ch = (y1 - PAD - top - GAP * (n - 1)) / n;
      g.rows.forEach((r, i) => r.forEach((k) => setY(k, top + i * (ch + GAP), top + i * (ch + GAP) + ch)));
      return;
    }
    for (const k of it.kids) if (k.contain) setY(k, y0 + HEAD, y1 - PAD);
  };
  for (const it of items.values()) {
    if (it.contain) continue;
    const d = frameDepth(it.n);
    let b0 = bandY[it.v] + d * HEAD, b1 = bandY[it.v] + bandH[it.v] - d * PAD;
    const r = rowOf.get(it.n.id);
    if (r && !r.inner) {
      const ch = (b1 - b0 - GAP * (r.n - 1)) / r.n;
      b0 += r.i * (ch + GAP);
      b1 = b0 + ch;
    }
    setY(it, b0, b1);
  }

  const kindOf = (layer: string): LayerKind => doc.layers.find((L) => L.id === layer)?.kind ?? "custom";
  const mkBox = (n: ArchyNode, r: { x: number; y: number; w: number; h: number }, frame: boolean, header: boolean): FigBox => {
    const look = nodeInfo(doc, n);
    return {
      id: n.id,
      layer: n.layer,
      kind: kindOf(n.layer),
      ...r,
      name: n.name,
      ...(o.sub && n.sub && !isGroup(n) ? { sub: n.sub } : {}),
      icon: look.icon,
      ...(look.glyph ? { glyph: look.glyph } : {}),
      group: isGroup(n),
      dashed: !!look.dashed,
      frame,
      header,
    };
  };

  // 테두리 — 다 그린 자손을 감싼다(안쪽 테두리부터)
  const frameRects = new Map<string, { x: number; y: number; w: number; h: number }>();
  const frameRect = (f: ArchyNode): { x: number; y: number; w: number; h: number } | null => {
    if (frameRects.has(f.id)) return frameRects.get(f.id)!;
    let x0 = Infinity, x1 = -Infinity;
    for (const k of childrenOf.get(f.id) ?? []) {
      const r = isFrame(k) ? frameRect(k) : xs.get(k.id) && { x: xs.get(k.id)!.x, w: xs.get(k.id)!.w };
      if (!r) continue;
      x0 = Math.min(x0, r.x);
      x1 = Math.max(x1, r.x + r.w);
    }
    if (x0 === Infinity) return null;
    const v = vOf.get(f.layer)!, d = frameDepth(f);
    const b0 = bandY[v], b1 = b0 + bandH[v];
    const r = { x: x0 - 3, y: b0 + d * HEAD, w: x1 - x0 + 6, h: b1 - d * PAD - (b0 + d * HEAD) };
    frameRects.set(f.id, r);
    return r;
  };
  const boxes: FigBox[] = [];
  const frames = nodes.filter(isFrame).sort((a, b) => frameDepth(a) - frameDepth(b) || cmp(a.id, b.id));
  for (const f of frames) {
    const r = frameRect(f);
    if (r) boxes.push(mkBox(f, r, true, true));
  }
  const emit = (it: Item) => {
    const { x, w } = xs.get(it.n.id)!, { y, h } = ys.get(it.n.id)!;
    boxes.push(mkBox(it.n, { x, y, w, h }, false, it.kids.some((k) => k.contain)));
    for (const k of it.kids) if (k.contain) emit(k);
  };
  // 아래 띠부터 — 위 띠 상자가 아래 상자 위에 그려지지는 않지만, 순서가 일정해야 같은 그림이 나온다
  const tops = [...items.values()].filter((it) => !it.contain).sort((a, b) => a.v - b.v || order(a, b));
  for (const it of tops) emit(it);

  // 빈 칸 — 레이어를 건너뛴 받침은 사이 띠에 옅은 칸(이 자리에 얹혀 있다)
  const rect = new Map(boxes.map((b) => [b.id, b]));
  const slots: FigSlot[] = [];
  for (const it of items.values()) {
    if (it.contain || !it.parent) continue;
    const a = items.get(it.parent)!;
    const R = rect.get(it.n.id)!;
    for (let v = a.v + 1; v < it.v; v++) slots.push({ from: it.n.id, to: a.n.id, kind: R.kind, x: R.x, y: bandY[v], w: R.w, h: bandH[v] });
  }
  slots.sort((a, b) => cmp(a.from, b.from) || a.y - b.y);

  // 보조 관계 선(옵션) — 받침이 아닌 레이어 간 관계
  const wires: FigWire[] = [];
  if (o.secondary) {
    const used = new Set<string>();
    for (const it of items.values()) if (!it.contain && it.link) used.add(it.link.id);
    for (const l of doc.links) {
      if (used.has(l.id)) continue;
      const U = rect.get(l.from), D = rect.get(l.to);
      if (!U || !D) continue;
      const vu = vOf.get(U.layer)!, vd = vOf.get(D.layer)!;
      if (vu === vd) continue;
      const [up, dn] = vu > vd ? [U, D] : [D, U];
      // 받침과 같은 상자 쌍(숨긴 레이어를 건너 이미 얹혀 있음)은 생략
      if (items.get(up.id)?.parent === dn.id) continue;
      const ox0 = Math.max(up.x, dn.x), ox1 = Math.min(up.x + up.w, dn.x + dn.w);
      let pts: Pt[];
      if (ox1 - ox0 > 16) {
        const mx = (ox0 + ox1) / 2;
        pts = [[mx, up.y + up.h], [mx, dn.y]];
      } else {
        const gy = bandY[vOf.get(dn.layer)!] - BAND_GAP / 2;
        const ux = up.x + up.w / 2, dx = dn.x + dn.w / 2;
        pts = [[ux, up.y + up.h], [ux, gy], [dx, gy], [dx, dn.y]];
      }
      wires.push({ kind: l.kind, from: l.from, to: l.to, pts });
    }
  }

  // 문서 안 요소 순서와 무관하게 — 같은 문서면 같은 그림
  wires.sort((a, b) => cmp(a.from, b.from) || cmp(a.to, b.to) || cmp(a.kind, b.kind));
  const bands: FigBand[] = shown.map((L, v) => ({ layer: L.id, index: layerIndex(doc, L.id), name: L.name, kind: L.kind, y: bandY[v], h: bandH[v] }));
  return {
    w: Math.round(contentRight + MARGIN),
    h: Math.round(contentBottom + (o.legend ? LEGEND_H : 0) + MARGIN),
    ...(o.title ? { title: doc.title } : {}),
    bands,
    boxes,
    slots,
    wires,
    legend: o.legend,
  };
}

// ---- SVG 문자열 -------------------------------------------------------------------------------

/** 내보낸 그림은 늘 밝은 테마(styles.css 의 밝은 값과 같게) */
export const LAYER_COLOR: Record<LayerKind, string> = {
  site: "#c2862a",
  infra: "#2f7de1",
  virtual: "#8b5cf6",
  service: "#119e7a",
  custom: "#64748b",
};
const INK = "#1b2130";
const MUTED = "#6a7284";
const FONT = "Pretendard, 'Malgun Gothic', 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";

/** 흰 바탕에 색을 a 만큼 섞은 불투명 색 — 투명도 없이 칠해야 파워포인트·인쇄에서 같다 */
export function tint(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (s: number) => Math.round(255 - (255 - ((n >> s) & 255)) * a).toString(16).padStart(2, "0");
  return `#${ch(16)}${ch(8)}${ch(0)}`;
}

export const escXml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const f1 = (v: number) => (Math.round(v * 10) / 10).toString();

export interface SvgOptions {
  /** 흰 배경 — false 면 투명 */
  background?: boolean;
  /** 아이콘 이름 → <symbol id="i-이름"> 마크업. 없으면 아이콘을 그리지 않는다(core 는 아이콘 세트를 모른다) */
  symbol?: (icon: string) => string | undefined;
}

export function figureSvg(fig: Figure, opts: SvgOptions = {}): string {
  const { background = true, symbol } = opts;
  const out: string[] = [];
  const icons = new Set<string>();
  const iconAt = (b: FigBox, x: number, y: number, color: string) => {
    if (b.glyph) {
      out.push(`<text x="${f1(x + ICON / 2)}" y="${f1(y + ICON / 2)}" font-size="${b.glyph.length > 1 ? 9 : 12}" font-weight="700" fill="${color}" text-anchor="middle" dominant-baseline="central">${escXml(b.glyph)}</text>`);
      return;
    }
    if (!symbol || !symbol(b.icon)) return;
    icons.add(b.icon);
    out.push(`<use href="#i-${b.icon}" xlink:href="#i-${b.icon}" x="${f1(x)}" y="${f1(y)}" width="${ICON}" height="${ICON}" color="${color}" style="color:${color}"/>`);
  };

  if (background) out.push(`<rect x="0" y="0" width="${fig.w}" height="${fig.h}" fill="#ffffff"/>`);
  if (fig.title) out.push(`<text x="${MARGIN}" y="${MARGIN + 16}" font-size="16" font-weight="700" fill="${INK}">${escXml(fig.title)}</text>`);

  // 띠와 레이어 이름
  const bandRight = fig.w - MARGIN;
  for (const b of fig.bands) {
    const c = LAYER_COLOR[b.kind];
    out.push(`<rect x="${MARGIN}" y="${f1(b.y - 3)}" width="${f1(bandRight - MARGIN)}" height="${f1(b.h + 6)}" rx="8" fill="${tint(c, 0.05)}"/>`);
    out.push(`<rect x="${MARGIN}" y="${f1(b.y - 3)}" width="4" height="${f1(b.h + 6)}" rx="2" fill="${c}"/>`);
    const cy = b.y + b.h / 2;
    out.push(`<text x="${MARGIN + 14}" y="${f1(cy - 3)}" font-size="11" font-weight="700" fill="${c}">L${b.index}</text>`);
    out.push(`<text x="${MARGIN + 14}" y="${f1(cy + 12)}" font-size="12.5" font-weight="600" fill="${INK}">${escXml(clipPx(b.name, LABEL_W - 24, 12.5))}</text>`);
  }

  // 빈 칸 — 레이어를 건너뛴 받침(얹힌 요소 색으로 아주 옅게, 테두리 없음)
  for (const s of fig.slots) out.push(`<rect x="${f1(s.x)}" y="${f1(s.y)}" width="${f1(s.w)}" height="${f1(s.h)}" rx="6" fill="${tint(LAYER_COLOR[s.kind], 0.1)}"/>`);

  // 상자 — 점선은 종류(구역(점선)·클러스터)대로만. 캔버스와 같다
  for (const b of fig.boxes) {
    const c = LAYER_COLOR[b.kind];
    const fill = b.frame ? "none" : tint(c, b.group ? 0.07 : 0.13);
    const dash = b.dashed ? ` stroke-dasharray="5 3"` : "";
    out.push(`<rect x="${f1(b.x)}" y="${f1(b.y)}" width="${f1(b.w)}" height="${f1(b.h)}" rx="6" fill="${fill}" stroke="${c}" stroke-width="1.2"${dash}/>`);
    if (b.header) {
      iconAt(b, b.x + 8, b.y + 6, c);
      out.push(`<text x="${f1(b.x + 8 + ICON + 6)}" y="${f1(b.y + 19)}" font-size="${NAME_PX}" font-weight="700" fill="${INK}">${escXml(clipPx(b.name, b.w - ICON - 22, NAME_PX))}</text>`);
      continue;
    }
    const name = clipPx(b.name, b.w - ICON - 22, NAME_PX);
    const rowW = ICON + 5 + textW(name, NAME_PX);
    const lines = b.sub ? 2 : 1;
    const cy = b.y + b.h / 2 - (lines === 2 ? 8 : 0);
    const x0 = b.x + (b.w - rowW) / 2;
    iconAt(b, x0, cy - ICON / 2, c);
    out.push(`<text x="${f1(x0 + ICON + 5)}" y="${f1(cy)}" font-size="${NAME_PX}" font-weight="700" fill="${INK}" dominant-baseline="central">${escXml(name)}</text>`);
    if (b.sub) out.push(`<text x="${f1(b.x + b.w / 2)}" y="${f1(cy + 17)}" font-size="${SUB_PX}" fill="${MUTED}" text-anchor="middle" dominant-baseline="central">${escXml(clipPx(b.sub, b.w - 14, SUB_PX))}</text>`);
  }

  // 보조 관계 선 — 상자 위에, 가장 긴 토막 가운데에 관계 이름(흰 바탕 — 글자 테두리는 파워포인트가 못 읽는다)
  for (const w of fig.wires) {
    const pts = w.pts.map((p) => `${f1(p[0])},${f1(p[1])}`).join(" ");
    out.push(`<polyline points="${pts}" fill="none" stroke="${MUTED}" stroke-width="1.1" stroke-dasharray="5 3"/>`);
    let best = 0, mx = w.pts[0][0], my = w.pts[0][1];
    for (let i = 1; i < w.pts.length; i++) {
      const [ax, ay] = w.pts[i - 1], [bx, by] = w.pts[i];
      const len = Math.hypot(bx - ax, by - ay);
      if (len > best) [best, mx, my] = [len, (ax + bx) / 2, (ay + by) / 2];
    }
    const label = linkKindLabel(w.kind), lw = textW(label, LABEL_PX) + 8;
    out.push(`<rect x="${f1(mx - lw / 2)}" y="${f1(my - 8)}" width="${f1(lw)}" height="16" rx="4" fill="#ffffff" stroke="${MUTED}" stroke-width="0.6"/>`);
    out.push(`<text x="${f1(mx)}" y="${f1(my)}" font-size="${LABEL_PX}" fill="${MUTED}" text-anchor="middle" dominant-baseline="central">${escXml(label)}</text>`);
  }

  if (fig.legend) {
    const t = tr().layered;
    const ly = fig.h - MARGIN - 6;
    const parts = [t.legendStack];
    if (fig.slots.length) parts.push(t.legendThrough);
    if (fig.wires.length) parts.push(t.legendOther);
    out.push(`<text x="${MARGIN}" y="${ly}" font-size="11" fill="${MUTED}">${escXml(parts.join("   ·   "))}</text>`);
  }

  const defs = [...icons].map((i) => symbol!(i)!).join("");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${fig.w} ${fig.h}" width="${fig.w}" height="${fig.h}" font-family="${escXml(FONT)}">` +
    (defs ? `<defs>${defs}</defs>` : "") +
    out.join("") +
    `</svg>`
  );
}

/** 문서 → 계층도 SVG 한 번에 */
export const layeredSvg = (doc: ArchyDoc, opts: LayeredOptions & SvgOptions = {}) => figureSvg(layoutLayered(doc, opts), opts);
