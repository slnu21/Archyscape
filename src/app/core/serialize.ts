import { tr } from "../i18n";
import { validAttrs } from "./attrs";
import { validEndpoints } from "./endpoints";
import { validRef } from "./ref";
import { isGroup } from "./geometry";
import { SCHEMA, type ArchyDoc, type EdgeKind, type LayerKind, type LinkKind, type Scenario } from "./types";

const LAYER_KINDS: LayerKind[] = ["site", "infra", "virtual", "service", "custom"];
const EDGE_KINDS: EdgeKind[] = ["network", "power", "storage", "data", "logical"];
const LINK_KINDS: LinkKind[] = ["runs-on", "located-in", "uses", "uplink", "stored-on"];

/** 불변식 위반 목록(사람이 읽는 말 — 화면 언어, CLI 는 한국어). 빈 배열이면 유효. ADR 0002 */
export function validate(doc: ArchyDoc): string[] {
  const errs: string[] = [];
  const t = tr().validate, W = t.what;
  const ids = new Map<string, string>();
  const claim = (id: string, what: string) => {
    if (typeof id !== "string" || !id) errs.push(t.emptyId(what));
    else if (ids.has(id)) errs.push(t.dupId(id, ids.get(id)!, what));
    else ids.set(id, what);
  };
  doc.layers.forEach((l) => {
    claim(l.id, W.layer);
    if (!LAYER_KINDS.includes(l.kind)) errs.push(t.unknownKind(W.layer, l.id, l.kind));
  });
  const layerIds = new Set(doc.layers.map((l) => l.id));
  const byId = new Map(doc.nodes.map((n) => [n.id, n]));
  doc.nodes.forEach((n) => {
    claim(n.id, W.node);
    if (!layerIds.has(n.layer)) errs.push(t.noLayer(n.id, n.layer));
    if (!Number.isFinite(n.x) || !Number.isFinite(n.y)) errs.push(t.badXY(n.id));
    if (n.u !== undefined && !(Number.isInteger(n.u?.pos) && Number.isInteger(n.u?.size) && n.u.pos >= 1 && n.u.size >= 1)) errs.push(t.badU(n.id));
    if (n.units !== undefined && !(Number.isInteger(n.units) && n.units >= 1)) errs.push(t.badUnits(n.id));
    if (n.attrs !== undefined && !validAttrs(n.attrs)) errs.push(t.badAttrs(n.id));
    if (n.endpoints !== undefined && !validEndpoints(n.endpoints)) errs.push(t.badEndpoints(n.id));
    if (n.ref !== undefined && !validRef(n.ref)) errs.push(t.badRef(n.id));
    if (n.parent !== undefined) {
      const p = byId.get(n.parent);
      if (!p) errs.push(t.noParent(n.id, n.parent));
      else if (p.layer !== n.layer) errs.push(t.parentOtherLayer(n.id, p.id));
      else if (!isGroup(p)) errs.push(t.parentNotGroup(n.id, p.id));
    }
  });
  // 포함 관계 순환
  for (const n of doc.nodes) {
    const seen = new Set<string>();
    let c: string | undefined = n.id;
    while (c) {
      if (seen.has(c)) {
        errs.push(t.parentCycle(n.id));
        break;
      }
      seen.add(c);
      c = byId.get(c)?.parent;
    }
  }
  doc.edges.forEach((e) => {
    claim(e.id, W.edge);
    const a = byId.get(e.from), b = byId.get(e.to);
    if (!a || !b) errs.push(t.edgeMissing(e.id));
    else if (a.layer !== b.layer) errs.push(t.edgeCross(e.id));
    if (!EDGE_KINDS.includes(e.kind)) errs.push(t.unknownKind(W.edge, e.id, e.kind));
  });
  doc.links.forEach((l) => {
    claim(l.id, W.link);
    const a = byId.get(l.from), b = byId.get(l.to);
    if (!a || !b) errs.push(t.linkMissing(l.id));
    else if (a.layer === b.layer) errs.push(t.linkSame(l.id));
    if (!LINK_KINDS.includes(l.kind)) errs.push(t.unknownKind(W.link, l.id, l.kind));
  });
  doc.scenarios.forEach((s) => claim(s.id, W.scenario));
  // 사용자 정의 종류 — 노드가 가리키는 정의가 없어도 기본 종류로 보이므로(fail-soft) 오류로 보지 않는다
  (doc.types ?? []).forEach((ct) => {
    claim(ct.id, W.type);
    if (typeof ct.label !== "string" || !ct.label.trim()) errs.push(t.typeNoLabel(ct.id));
    if (typeof ct.base !== "string") errs.push(t.typeNoBase(ct.id));
  });
  return errs;
}

/** 선택 필드 also(동시 갈래)를 다듬는다 — 배열이 아니거나 from/to 가 글자가 아닌 갈래는 버린다(fail-soft) */
function cleanScenario(s: Scenario): Scenario {
  if (!s || !Array.isArray(s.steps)) return s;
  return {
    ...s,
    steps: s.steps.map((st) => {
      if (!st || !("also" in st)) return st;
      const { also, ...main } = st;
      const ok = Array.isArray(also) ? also.filter((b) => b && typeof b.from === "string" && typeof b.to === "string").map((b) => ({ from: b.from, to: b.to })) : [];
      return ok.length ? { ...main, also: ok } : main;
    }),
  };
}

export type ParseResult = { ok: true; doc: ArchyDoc } | { ok: false, errors: string[] };

/** 파일 텍스트 → 문서. 스키마 버전이 다르거나 불변식이 깨지면 열지 않는다(사용자 데이터 보호). */
export function parseDoc(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    return { ok: false, errors: [tr().validate.notJson((e as Error).message)] };
  }
  if (!raw || typeof raw !== "object") return { ok: false, errors: [tr().validate.notObject] };
  const r = raw as Partial<ArchyDoc>;
  if (r.schema !== SCHEMA) return { ok: false, errors: [tr().validate.badSchema(String(r.schema), SCHEMA)] };
  const doc: ArchyDoc = {
    schema: SCHEMA,
    title: typeof r.title === "string" ? r.title : tr().doc.untitled,
    layers: Array.isArray(r.layers) ? r.layers : [],
    nodes: Array.isArray(r.nodes) ? r.nodes : [],
    edges: Array.isArray(r.edges) ? r.edges : [],
    links: Array.isArray(r.links) ? r.links : [],
    scenarios: Array.isArray(r.scenarios) ? r.scenarios.map(cleanScenario) : [],
  };
  if (Array.isArray(r.types) && r.types.length) doc.types = r.types;
  if (!doc.layers.length) return { ok: false, errors: [tr().validate.noLayers] };
  const errors = validate(doc);
  return errors.length ? { ok: false, errors } : { ok: true, doc };
}

export const serializeDoc = (doc: ArchyDoc) => JSON.stringify(doc, null, 2) + "\n";
