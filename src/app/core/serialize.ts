import { isGroup } from "./geometry";
import { SCHEMA, type ArchyDoc, type EdgeKind, type LayerKind, type LinkKind } from "./types";

const LAYER_KINDS: LayerKind[] = ["site", "infra", "virtual", "service", "custom"];
const EDGE_KINDS: EdgeKind[] = ["network", "power", "storage", "data", "logical"];
const LINK_KINDS: LinkKind[] = ["runs-on", "located-in", "uses", "uplink", "stored-on"];

/** 불변식 위반 목록(사람이 읽는 한국어). 빈 배열이면 유효. ADR 0002 */
export function validate(doc: ArchyDoc): string[] {
  const errs: string[] = [];
  const ids = new Map<string, string>();
  const claim = (id: string, what: string) => {
    if (typeof id !== "string" || !id) errs.push(`${what}: id 가 비어 있습니다`);
    else if (ids.has(id)) errs.push(`id 중복: ${id} (${ids.get(id)}, ${what})`);
    else ids.set(id, what);
  };
  doc.layers.forEach((l) => {
    claim(l.id, "레이어");
    if (!LAYER_KINDS.includes(l.kind)) errs.push(`레이어 ${l.id}: 모르는 종류 ${l.kind}`);
  });
  const layerIds = new Set(doc.layers.map((l) => l.id));
  const byId = new Map(doc.nodes.map((n) => [n.id, n]));
  doc.nodes.forEach((n) => {
    claim(n.id, "요소");
    if (!layerIds.has(n.layer)) errs.push(`요소 ${n.id}: 없는 레이어 ${n.layer}`);
    if (!Number.isFinite(n.x) || !Number.isFinite(n.y)) errs.push(`요소 ${n.id}: 좌표가 숫자가 아닙니다`);
    if (n.u !== undefined && !(Number.isInteger(n.u?.pos) && Number.isInteger(n.u?.size) && n.u.pos >= 1 && n.u.size >= 1)) errs.push(`요소 ${n.id}: U 위치가 올바르지 않습니다`);
    if (n.units !== undefined && !(Number.isInteger(n.units) && n.units >= 1)) errs.push(`요소 ${n.id}: 랙 높이가 올바르지 않습니다`);
    if (n.parent !== undefined) {
      const p = byId.get(n.parent);
      if (!p) errs.push(`요소 ${n.id}: 없는 부모 ${n.parent}`);
      else if (p.layer !== n.layer) errs.push(`요소 ${n.id}: 부모 ${p.id} 가 다른 레이어입니다`);
      else if (!isGroup(p)) errs.push(`요소 ${n.id}: 부모 ${p.id} 는 그룹이 아닙니다`);
    }
  });
  // 포함 관계 순환
  for (const n of doc.nodes) {
    const seen = new Set<string>();
    let c: string | undefined = n.id;
    while (c) {
      if (seen.has(c)) {
        errs.push(`요소 ${n.id}: 포함 관계가 순환합니다`);
        break;
      }
      seen.add(c);
      c = byId.get(c)?.parent;
    }
  }
  doc.edges.forEach((e) => {
    claim(e.id, "연결");
    const a = byId.get(e.from), b = byId.get(e.to);
    if (!a || !b) errs.push(`연결 ${e.id}: 없는 요소를 잇습니다`);
    else if (a.layer !== b.layer) errs.push(`연결 ${e.id}: 양 끝이 다른 레이어입니다(레이어 간은 관계로)`);
    if (!EDGE_KINDS.includes(e.kind)) errs.push(`연결 ${e.id}: 모르는 종류 ${e.kind}`);
  });
  doc.links.forEach((l) => {
    claim(l.id, "관계");
    const a = byId.get(l.from), b = byId.get(l.to);
    if (!a || !b) errs.push(`관계 ${l.id}: 없는 요소를 잇습니다`);
    else if (a.layer === b.layer) errs.push(`관계 ${l.id}: 양 끝이 같은 레이어입니다(같은 레이어는 연결로)`);
    if (!LINK_KINDS.includes(l.kind)) errs.push(`관계 ${l.id}: 모르는 종류 ${l.kind}`);
  });
  doc.scenarios.forEach((s) => claim(s.id, "시나리오"));
  // 사용자 정의 종류 — 노드가 가리키는 정의가 없어도 기본 종류로 보이므로(fail-soft) 오류로 보지 않는다
  (doc.types ?? []).forEach((t) => {
    claim(t.id, "사용자 개체");
    if (typeof t.label !== "string" || !t.label.trim()) errs.push(`사용자 개체 ${t.id}: 이름이 비어 있습니다`);
    if (typeof t.base !== "string") errs.push(`사용자 개체 ${t.id}: 기본 종류가 없습니다`);
  });
  return errs;
}

export type ParseResult = { ok: true; doc: ArchyDoc } | { ok: false, errors: string[] };

/** 파일 텍스트 → 문서. 스키마 버전이 다르거나 불변식이 깨지면 열지 않는다(사용자 데이터 보호). */
export function parseDoc(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    return { ok: false, errors: [`JSON 이 아닙니다: ${(e as Error).message}`] };
  }
  if (!raw || typeof raw !== "object") return { ok: false, errors: ["문서 객체가 아닙니다"] };
  const r = raw as Partial<ArchyDoc>;
  if (r.schema !== SCHEMA) return { ok: false, errors: [`지원하지 않는 스키마: ${String(r.schema)} (이 버전은 ${SCHEMA})`] };
  const doc: ArchyDoc = {
    schema: SCHEMA,
    title: typeof r.title === "string" ? r.title : "제목 없음",
    layers: Array.isArray(r.layers) ? r.layers : [],
    nodes: Array.isArray(r.nodes) ? r.nodes : [],
    edges: Array.isArray(r.edges) ? r.edges : [],
    links: Array.isArray(r.links) ? r.links : [],
    scenarios: Array.isArray(r.scenarios) ? r.scenarios : [],
  };
  if (Array.isArray(r.types) && r.types.length) doc.types = r.types;
  if (!doc.layers.length) return { ok: false, errors: ["레이어가 하나도 없습니다"] };
  const errors = validate(doc);
  return errors.length ? { ok: false, errors } : { ok: true, doc };
}

export const serializeDoc = (doc: ArchyDoc) => JSON.stringify(doc, null, 2) + "\n";
