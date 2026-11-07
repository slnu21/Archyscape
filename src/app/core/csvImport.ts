// CSV 가져오기 — 표(엑셀·자산 대장)에서 요소를 한꺼번에 넣는다. 전부 순수 함수.
// 1) parseCsv: 글자 → 표  2) planImport: 열 이름을 알아보고 행마다 무엇을 할지(추가·갱신·건너뜀)  3) applyImport: 문서에 넣고 자동 배치.
// 배치: 그룹(랙·구역) 안은 격자, 올려놓을 곳(on)이 있으면 그 위에 격자(앵커가 커지고 옆을 민다), 나머지는 기존 그림 오른쪽 빈 곳.

import { DICTS } from "../i18n";
import { suggestLinkKind } from "./anchor";
import { LAYER_KINDS, NODE_H, NODE_TYPES, NODE_W, typeInfo } from "./catalog";
import { addLayer, addLink } from "./commands";
import { endpointProblem } from "./endpoints";
import { box, descendants, isGroup } from "./geometry";
import { layerIndex, newId, nodeById } from "./query";
import { fitStack, GAP, GROUP_HEAD, moveWithRiders, PAD, settle } from "./stack";
import type { ArchyDoc, ArchyNode, Attr, Endpoint, EndpointKind, LayerKind } from "./types";

// ── 1. CSV ──

/** RFC 4180 쯤 — 따옴표("" 이스케이프)·줄바꿈 든 칸·BOM. 구분자는 첫 줄에서 탭 > 세미콜론 > 쉼표 중 많은 것. 빈 줄은 뺀다. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const first = src.slice(0, src.search(/\r?\n|$/));
  const count = (c: string) => first.split(c).length - 1;
  const sep = count("\t") > 0 && count("\t") >= count(",") ? "\t" : count(";") > count(",") ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === sep) {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some((c) => c !== ""));
}

// ── 2. 계획 ──

export type ColumnRole = "name" | "type" | "layer" | "parent" | "on" | "sub" | "id" | EndpointKind | "attr";

const ROLE_ALIASES: Record<Exclude<ColumnRole, "attr">, string[]> = {
  name: ["name", "이름", "hostname", "호스트명", "장비명", "요소"],
  type: ["type", "종류", "유형"],
  layer: ["layer", "레이어"],
  parent: ["parent", "소속", "부모", "그룹", "group", "rack", "랙", "zone", "구역"],
  on: ["on", "anchor", "앵커", "runs-on", "runs on", "위치", "올려놓을 곳", "아래 요소", "below"],
  sub: ["sub", "description", "설명"],
  id: ["id"],
  ssh: ["ssh"],
  rdp: ["rdp"],
  vnc: ["vnc"],
  web: ["web", "url", "http", "https", "웹"],
};

/** 머리줄 이름 → 역할(모르는 이름은 속성 열) */
export function columnRole(header: string): ColumnRole {
  const h = header.trim().toLowerCase();
  for (const [role, names] of Object.entries(ROLE_ALIASES)) if (names.includes(h)) return role as ColumnRole;
  return "attr";
}

export type ImportIssue = "noName" | "badType" | "badLayer" | "noParent" | "noAnchor" | "badEndpoint" | "dupInFile";

export interface ImportRow {
  /** 파일의 줄 번호(머리줄 = 1) */
  line: number;
  name: string;
  type: string;
  /** 있는 레이어 id, 또는 새로 만들 레이어 "new:<kind>" */
  layer: string;
  action: "add" | "update" | "skip";
  issues: ImportIssue[];
  /** 갱신할 기존 요소 */
  existing?: string;
  parent?: string;
  on?: string;
  sub?: string;
  attrs: Attr[];
  endpoints: Endpoint[];
}

export interface ImportPlan {
  columns: { header: string; role: ColumnRole }[];
  rows: ImportRow[];
  added: number;
  updated: number;
  skipped: number;
  newLayers: LayerKind[];
}

const KIND_ORDER: LayerKind[] = ["site", "infra", "virtual", "service"];
const CAT_KIND: Record<string, LayerKind> = { 네트워크: "infra", "서버·전원": "infra", 가상화: "virtual", 소프트웨어: "service" };
const DEFAULT_TYPE: Record<LayerKind, string> = { site: "zone", infra: "server", virtual: "vm", service: "service", custom: "note" };
const low = (s: string) => s.trim().toLowerCase();

/** 키·한국어 이름·영어 이름 → 종류 키 */
export function resolveType(v: string): string | null {
  const s = low(v);
  if (!s) return null;
  for (const k of Object.keys(NODE_TYPES)) if (low(k) === s || low(NODE_TYPES[k].label) === s || low(DICTS.ko.types[k] ?? "") === s || low(DICTS.en.types[k] ?? "") === s) return k;
  return null;
}

/** 종류가 사는 레이어 성격(기본 개체는 null — 구역은 건물·공간) */
const kindOfType = (type: string): LayerKind | null => (type === "zone" || type === "zoneDashed" ? "site" : CAT_KIND[typeInfo(type).cat] ?? null);

/** "root@10.0.0.11:2222" · "[fe80::1]:3390" · "https://idrac.local:8443/ui" → 접속 */
export function parseEndpoint(kind: EndpointKind, v: string): Endpoint | null {
  let s = v.trim();
  if (!s) return null;
  if (kind === "web") s = s.replace(/^https?:\/\//i, "").replace(/[/?#].*$/, "");
  let user: string | undefined;
  const at = s.lastIndexOf("@");
  if (at > 0) {
    user = s.slice(0, at);
    s = s.slice(at + 1);
  }
  let host = s, port: number | undefined;
  const v6 = /^\[([^\]]+)\](?::(\d+))?$/.exec(s);
  if (v6) {
    host = v6[1];
    port = v6[2] ? Number(v6[2]) : undefined;
  } else {
    const m = /^([^:]+):(\d+)$/.exec(s);
    if (m) {
      host = m[1];
      port = Number(m[2]);
    }
  }
  const e: Endpoint = { kind, host };
  if (port !== undefined) e.port = port;
  if (user && kind === "ssh") e.user = user;
  return endpointProblem(e) ? null : e;
}

/** 이름(또는 id)으로 찾기 — 대소문자 무시 */
const byName = (doc: ArchyDoc, name: string): ArchyNode | undefined => {
  const s = low(name);
  return doc.nodes.find((n) => n.id === name) ?? doc.nodes.find((n) => low(n.name) === s);
};

export function planImport(doc: ArchyDoc, table: string[][]): ImportPlan {
  const [head = [], ...body] = table;
  const columns = head.map((h) => ({ header: h, role: columnRole(h) }));
  const col = (role: ColumnRole) => columns.findIndex((c) => c.role === role);
  const ci = { name: col("name"), type: col("type"), layer: col("layer"), parent: col("parent"), on: col("on"), sub: col("sub"), id: col("id") };
  const cell = (r: string[], i: number) => (i >= 0 ? (r[i] ?? "").trim() : "");
  const newLayers: LayerKind[] = [];
  const layerOfKind = (k: LayerKind): string => {
    const L = doc.layers.find((x) => x.kind === k);
    if (L) return L.id;
    if (!newLayers.includes(k)) newLayers.push(k);
    return `new:${k}`;
  };
  const resolveLayer = (v: string): string | null => {
    const s = low(v);
    const L =
      doc.layers.find((x) => low(x.id) === s || low(x.name) === s) ??
      (/^\d+$/.test(s) ? doc.layers[Number(s)] : undefined) ??
      doc.layers.find((x) => low(x.kind) === s || low(LAYER_KINDS[x.kind]) === s || low(DICTS.en.layerKinds[x.kind] ?? "") === s);
    if (L) return L.id;
    const k = KIND_ORDER.find((k) => low(k) === s || low(LAYER_KINDS[k]) === s || low(DICTS.en.layerKinds[k] ?? "") === s);
    return k ? layerOfKind(k) : null;
  };
  const order = (layer: string) => (layer.startsWith("new:") ? doc.layers.length + KIND_ORDER.indexOf(layer.slice(4) as LayerKind) : layerIndex(doc, layer));

  const rows: ImportRow[] = [];
  const seen = new Map<string, number>();
  // 같은 파일 안 이름 → 행(올려놓을 곳·소속을 파일 안에서도 찾는다)
  const inFile = new Map<string, ImportRow>();
  body.forEach((r, i) => {
    const line = i + 2;
    const name = cell(r, ci.name);
    const issues: ImportIssue[] = [];
    const attrs: Attr[] = [];
    const endpoints: Endpoint[] = [];
    columns.forEach((c, j) => {
      const v = (r[j] ?? "").trim();
      if (!v) return;
      if (c.role === "attr") attrs.push({ key: c.header.trim(), value: v });
      else if (c.role === "ssh" || c.role === "rdp" || c.role === "vnc" || c.role === "web") {
        const e = parseEndpoint(c.role, v);
        if (e) endpoints.push(e);
        else issues.push("badEndpoint");
      }
    });
    const row: ImportRow = { line, name, type: "", layer: "", action: "add", issues, attrs, endpoints };
    const sub = cell(r, ci.sub);
    if (sub) row.sub = sub;
    if (!name) {
      row.action = "skip";
      issues.push("noName");
      rows.push(row);
      return;
    }
    if (seen.has(low(name))) {
      row.action = "skip";
      issues.push("dupInFile");
      rows.push(row);
      return;
    }
    seen.set(low(name), line);
    // 종류
    const tv = cell(r, ci.type);
    let type = tv ? resolveType(tv) : null;
    if (tv && !type) {
      row.action = "skip";
      issues.push("badType");
      rows.push(row);
      return;
    }
    // 올려놓을 곳 — 파일 안 먼저, 없으면 문서
    const onName = cell(r, ci.on);
    const onRow = onName ? inFile.get(low(onName)) : undefined;
    const onNode = onName && !onRow ? byName(doc, onName) : undefined;
    // 레이어: 열 > 올려놓을 곳의 바로 위 > 종류 > 기본(장비)
    const lv = cell(r, ci.layer);
    let layer: string | null = lv ? resolveLayer(lv) : null;
    if (lv && !layer) {
      row.action = "skip";
      issues.push("badLayer");
      rows.push(row);
      return;
    }
    if (!layer && (onRow || onNode)) {
      const below = onRow ? onRow.layer : onNode!.layer;
      const bi = order(below);
      const above = below.startsWith("new:") ? null : doc.layers[bi + 1];
      layer = above ? above.id : layerOfKind(KIND_ORDER[Math.min(KIND_ORDER.length - 1, Math.max(0, KIND_ORDER.indexOf(below.startsWith("new:") ? (below.slice(4) as LayerKind) : doc.layers[bi].kind) + 1))]);
    }
    if (!layer && type) {
      const k = kindOfType(type);
      if (k) layer = layerOfKind(k);
    }
    if (!layer) layer = layerOfKind("infra");
    if (!type) {
      const k = layer.startsWith("new:") ? (layer.slice(4) as LayerKind) : doc.layers.find((x) => x.id === layer)?.kind ?? "infra";
      type = DEFAULT_TYPE[k];
    }
    row.type = type;
    row.layer = layer;
    // 올려놓을 곳은 아래 레이어여야
    if (onName) {
      const ol = onRow ? onRow.layer : onNode?.layer;
      if (ol && order(ol) < order(layer)) row.on = onRow ? onRow.name : onNode!.id;
      else issues.push("noAnchor");
    }
    // 소속 — 같은 레이어 그룹
    const pName = cell(r, ci.parent);
    if (pName) {
      const pRow = inFile.get(low(pName));
      const pNode = !pRow ? byName(doc, pName) : undefined;
      if (pRow && pRow.layer === layer && typeInfo(pRow.type).group) row.parent = pRow.name;
      else if (pNode && pNode.layer === layer && isGroup(pNode)) row.parent = pNode.id;
      else issues.push("noParent");
    }
    // 이미 있으면 갱신(같은 레이어의 같은 이름, 또는 id 열)
    const idv = cell(r, ci.id);
    const ex = (idv && nodeById(doc, idv)) || doc.nodes.find((n) => n.layer === layer && low(n.name) === low(name));
    if (ex) {
      row.action = "update";
      row.existing = ex.id;
    }
    rows.push(row);
    inFile.set(low(name), row);
  });
  return {
    columns,
    rows,
    added: rows.filter((r) => r.action === "add").length,
    updated: rows.filter((r) => r.action === "update").length,
    skipped: rows.filter((r) => r.action === "skip").length,
    newLayers: KIND_ORDER.filter((k) => newLayers.includes(k) && rows.some((r) => r.action === "add" && r.layer === `new:${k}`)),
  };
}

// ── 3. 넣기 ──

const mergeAttrs = (old: Attr[] = [], add: Attr[]): Attr[] => {
  const out = old.map((a) => ({ ...a }));
  for (const a of add) {
    const hit = out.find((o) => low(o.key) === low(a.key));
    if (hit) hit.value = a.value;
    else out.push(a);
  }
  return out;
};
const mergeEndpoints = (old: Endpoint[] = [], add: Endpoint[]): Endpoint[] => [...old, ...add.filter((e) => !old.some((o) => o.kind === e.kind && o.host === e.host && o.port === e.port))];

/** 부모 안에서 일반 카드가 놓일 다음 칸 — 이미 있는 자식 아래로 2열 격자 */
function slotIn(doc: ArchyDoc, parentId: string, i: number): { x: number; y: number } {
  const g = box(nodeById(doc, parentId)!);
  const cols = Math.max(1, Math.floor((g.x1 - g.x0 - 2 * PAD + GAP) / (NODE_W + GAP)));
  return { x: g.x0 + PAD + NODE_W / 2 + (i % cols) * (NODE_W + GAP), y: g.y0 + GROUP_HEAD + NODE_H / 2 + Math.floor(i / cols) * (NODE_H + GAP) };
}

/**
 * 계획대로 넣는다 — 되돌릴 지점 하나로 쓰도록 문서 하나를 돌려준다.
 * 새 레이어 → 새 요소(소속·관계) → 그룹 안 격자 → 올려놓을 곳 격자(아래 레이어부터) → 맨 위 그룹·카드를 오른쪽 빈 곳에 줄 세우기.
 */
export function applyImport(doc: ArchyDoc, plan: ImportPlan): { doc: ArchyDoc; ids: string[]; updated: string[] } {
  let next = doc;
  const layerId = new Map<string, string>();
  for (const k of plan.newLayers) {
    const before = next.layers.length;
    const at = next.layers.findIndex((L) => KIND_ORDER.indexOf(L.kind) > KIND_ORDER.indexOf(k));
    const r = addLayer(next, LAYER_KINDS[k], k, at < 0 ? before : at);
    next = r.doc;
    layerId.set(`new:${k}`, r.id);
  }
  const L = (l: string) => layerId.get(l) ?? l;
  const idOf = new Map<string, string>(); // 행 이름(소문자) → 요소 id
  const ids: string[] = [];
  const updated: string[] = [];
  // 기준선 — 지금 그림의 오른쪽
  const xs = next.nodes.map((n) => box(n).x1);
  const baseX = xs.length ? Math.ceil((Math.max(...xs) + 80) / 10) * 10 : 60;
  const baseY = 60;

  for (const r of plan.rows) {
    if (r.action === "skip") continue;
    if (r.action === "update") {
      const id = r.existing!;
      next = {
        ...next,
        nodes: next.nodes.map((n) => {
          if (n.id !== id) return n;
          const m: ArchyNode = { ...n };
          if (r.sub) m.sub = r.sub;
          if (r.attrs.length) m.attrs = mergeAttrs(n.attrs, r.attrs);
          if (r.endpoints.length) m.endpoints = mergeEndpoints(n.endpoints, r.endpoints);
          return m;
        }),
      };
      idOf.set(low(r.name), id);
      updated.push(id);
      continue;
    }
    const id = newId(next, r.type);
    const group = !!typeInfo(r.type).group;
    const n: ArchyNode = group ? { id, layer: L(r.layer), type: r.type, name: r.name, x: baseX, y: baseY, w: 280, h: 180 } : { id, layer: L(r.layer), type: r.type, name: r.name, x: baseX, y: baseY };
    if (r.sub) n.sub = r.sub;
    if (r.attrs.length) n.attrs = r.attrs;
    if (r.endpoints.length) n.endpoints = r.endpoints;
    next = { ...next, nodes: [...next.nodes, n] };
    idOf.set(low(r.name), id);
    ids.push(id);
  }
  const ref = (v: string | undefined) => (v ? idOf.get(low(v)) ?? (nodeById(next, v) ? v : undefined) : undefined);
  const added = plan.rows.filter((r) => r.action === "add");

  // 소속 — 그룹부터(그룹 안 그룹), 그다음 카드
  const placedIn = new Map<string, number>(); // 부모 → 이번에 넣은 카드 수
  const existingKids = (pid: string) => next.nodes.filter((m) => m.parent === pid && !isGroup(m) && !ids.includes(m.id)).length;
  for (const r of [...added.filter((r) => typeInfo(r.type).group), ...added.filter((r) => !typeInfo(r.type).group)]) {
    const pid = ref(r.parent);
    if (!pid) continue;
    const id = idOf.get(low(r.name))!;
    next = { ...next, nodes: next.nodes.map((m) => (m.id === id ? { ...m, parent: pid } : m)) };
  }
  // 그룹 안 배치 — 깊은 그룹부터 위로: 카드 격자, 그 아래 하위 그룹을 한 줄로
  const depth = (id: string): number => {
    const p = nodeById(next, id)?.parent;
    return p ? 1 + depth(p) : 0;
  };
  const groupsToFill = [...new Set(added.map((r) => ref(r.parent)).filter((p): p is string => !!p))].sort((a, b) => depth(b) - depth(a));
  for (const pid of groupsToFill) {
    const kids = added.filter((r) => ref(r.parent) === pid).map((r) => idOf.get(low(r.name))!);
    let i = existingKids(pid) + (placedIn.get(pid) ?? 0);
    let bottom = box(nodeById(next, pid)!).y0 + GROUP_HEAD;
    for (const id of kids.filter((k) => !isGroup(nodeById(next, k)!))) {
      const at = slotIn(next, pid, i++);
      next = { ...next, nodes: next.nodes.map((m) => (m.id === id ? { ...m, x: at.x, y: at.y } : m)) };
      bottom = Math.max(bottom, at.y + NODE_H / 2);
    }
    placedIn.set(pid, i);
    let x = box(nodeById(next, pid)!).x0 + PAD;
    for (const id of kids.filter((k) => isGroup(nodeById(next, k)!))) {
      const g = nodeById(next, id)!;
      const gb = box(g);
      const dx = x - gb.x0, dy = bottom + GAP - gb.y0;
      next = moveWithRiders(next, [id], dx, dy, []);
      // 자손도 같이(moveMany 는 그룹 자손을 함께 옮긴다)
      x = box(nodeById(next, id)!).x1 + GAP;
    }
    for (const id of kids) next = settle(next, id);
  }

  // 올려놓을 곳 — 앵커 위치로 옮기고 관계, 아래 레이어 앵커부터 격자·키우기
  const anchors: string[] = [];
  for (const r of added.filter((r) => r.on).sort((a, b) => layerIndex(next, L(a.layer)) - layerIndex(next, L(b.layer)))) {
    const id = idOf.get(low(r.name))!;
    const aid = ref(r.on)!;
    const a = nodeById(next, aid);
    if (!a) continue;
    const ab = box(a);
    const me = nodeById(next, id)!;
    const mb = box(me);
    next = moveWithRiders(next, [id], ab.cx - mb.cx, ab.cy - mb.cy, []);
    next = addLink(next, id, aid, suggestLinkKind(next, nodeById(next, id)!, a)).doc;
    if (!anchors.includes(aid)) anchors.push(aid);
  }
  for (const aid of anchors.sort((a, b) => layerIndex(next, nodeById(next, a)!.layer) - layerIndex(next, nodeById(next, b)!.layer))) next = fitStack(next, aid);

  // 맨 위(소속도 앵커도 없는) 새 요소 — 레이어마다 기준선부터 줄 세우기: 그룹은 한 줄, 카드는 그 아래 6열 격자
  const top = added.filter((r) => !ref(r.parent) && !r.on).map((r) => idOf.get(low(r.name))!);
  const byLayer = new Map<string, string[]>();
  for (const id of top) {
    const l = nodeById(next, id)!.layer;
    byLayer.set(l, [...(byLayer.get(l) ?? []), id]);
  }
  for (const list of byLayer.values()) {
    let x = baseX, rowBottom = baseY;
    for (const id of list.filter((k) => isGroup(nodeById(next, k)!))) {
      const gb = box(nodeById(next, id)!);
      next = moveWithRiders(next, [id, ...descendants(next, id)], x - gb.x0, baseY - gb.y0);
      const nb = box(nodeById(next, id)!);
      x = nb.x1 + 40;
      rowBottom = Math.max(rowBottom, nb.y1);
    }
    const cards = list.filter((k) => !isGroup(nodeById(next, k)!));
    const y0 = rowBottom === baseY ? baseY : rowBottom + 40;
    cards.forEach((id, i) => {
      const at = { x: baseX + NODE_W / 2 + (i % 6) * (NODE_W + 20), y: y0 + NODE_H / 2 + Math.floor(i / 6) * (NODE_H + 20) };
      const n = nodeById(next, id)!;
      next = moveWithRiders(next, [id], at.x - n.x, at.y - n.y);
    });
  }
  return { doc: next, ids, updated };
}
