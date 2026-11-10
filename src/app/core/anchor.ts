// 앵커 스냅 — "올려놓는 것이 곧 관계를 만드는 것".
// 위 레이어 요소를 참조 레이어(보통 바로 아래) 요소 위에 놓으면 위치를 맞추고 관계 종류를 제안한다.

import { tr, typeLabel } from "../i18n";
import { typeInfo } from "./catalog";
import * as C from "./commands";
import { box, isGroup } from "./geometry";
import { layerById, layerIndex, nodeById, nodesOfLayer } from "./query";
import type { ArchyDoc, ArchyNode, LinkKind } from "./types";

/** (x,y) 아래에 있는 참조 레이어 요소 — 일반 노드를 그룹보다, 작은 그룹을 큰 그룹보다 먼저 */
export function anchorAt(doc: ArchyDoc, refLayer: string, x: number, y: number): ArchyNode | undefined {
  const hits = nodesOfLayer(doc, refLayer).filter((n) => {
    const b = box(n);
    return x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;
  });
  const leaves = hits.filter((n) => !isGroup(n));
  if (leaves.length) {
    return leaves.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
  }
  return hits.sort((a, b) => area(a) - area(b))[0];
}
const area = (n: ArchyNode) => {
  const b = box(n);
  return (b.x1 - b.x0) * (b.y1 - b.y0);
};

const COMPUTE = new Set(["server", "cluster", "vm", "container"]);
const SOFTWARE = new Set(["service", "web", "db", "queue"]);

/** 위 요소(upper)를 아래 요소(lower) 위에 놓을 때 어울리는 관계 종류 */
export function suggestLinkKind(doc: ArchyDoc, upper: ArchyNode, lower: ArchyNode): LinkKind {
  const lk = layerById(doc, lower.layer)?.kind;
  if (lk === "site" || lower.type === "rack" || lower.type === "zone" || lower.type === "zoneDashed") return "located-in";
  if (upper.type === "user" && lower.type === "workstation") return "uses";
  if (upper.type === "vswitch" && (lower.type === "switch" || lower.type === "router" || lower.type === "firewall")) return "uplink";
  if (lower.type === "storage") return "stored-on";
  if ((COMPUTE.has(upper.type) || SOFTWARE.has(upper.type)) && (COMPUTE.has(lower.type) || lower.type === "workstation")) return "runs-on";
  return lk === "infra" || lk === "virtual" ? "runs-on" : "uses";
}

/** 스냅 위치: 일반 요소 위면 그 중심으로, 그룹 위면 그대로(안에 놓기) */
export function snapPosition(upper: ArchyNode, anchor: ArchyNode, at: { x: number; y: number }): { x: number; y: number } {
  if (isGroup(upper) || isGroup(anchor)) return at;
  return { x: anchor.x, y: anchor.y };
}

/** 포함 관계를 거슬러 올라간 그룹 id 들(가까운 것부터) */
export function ancestors(doc: ArchyDoc, id: string): string[] {
  const out: string[] = [];
  let p = nodeById(doc, id)?.parent;
  while (p && !out.includes(p)) {
    out.push(p);
    p = nodeById(doc, p)?.parent;
  }
  return out;
}

/** 이미 같은 두 요소 사이에 관계가 있으면 새로 만들지 않는다(종류 무관) */
export const linked = (doc: ArchyDoc, a: string, b: string) => doc.links.some((l) => (l.from === a && l.to === b) || (l.from === b && l.to === a));

/**
 * 노드 id 를 참조 레이어 요소 위에 놓았다고 보고 스냅 + 관계 추가.
 * 참조 레이어가 노드보다 아래일 때만(관계는 위 → 아래). 바뀐 게 없으면 같은 doc.
 */
export function anchorDrop(doc: ArchyDoc, id: string, refLayer: string): { doc: ArchyDoc; anchor: ArchyNode | null; kind: LinkKind | null } {
  const n = nodeById(doc, id);
  if (!n || layerIndex(doc, refLayer) < 0 || layerIndex(doc, refLayer) >= layerIndex(doc, n.layer)) return { doc, anchor: null, kind: null };
  const b = box(n);
  const anchor = anchorAt(doc, refLayer, b.cx, b.cy);
  if (!anchor) return { doc, anchor: null, kind: null };
  let next = doc;
  const pos = snapPosition(n, anchor, { x: n.x, y: n.y });
  if (pos.x !== n.x || pos.y !== n.y) next = C.placeNodes(next, { [n.id]: pos }, n.id);
  if (linked(next, n.id, anchor.id)) return { doc: next, anchor, kind: null };
  // 감싼 그룹(랙 등)이 이미 그 앵커에 묶여 있으면 중복 관계를 만들지 않는다
  if (ancestors(next, n.id).some((g) => linked(next, g, anchor.id))) return { doc: next, anchor, kind: null };
  const kind = suggestLinkKind(next, n, anchor);
  // 옮겨 심기: 같은 참조 레이어의 다른 요소로 가던 같은 종류 관계는 새 앵커로 바꾼다(VM 이 다른 호스트로 이동)
  const stale = next.links.filter((l) => l.from === n.id && l.kind === kind && l.to !== anchor.id && nodeById(next, l.to)?.layer === refLayer);
  for (const l of stale) next = C.deleteLink(next, l.id);
  return { doc: C.addLink(next, n.id, anchor.id, kind).doc, anchor, kind };
}

/** 아래 요소에서 위 레이어로 올릴 때 만들 종류 */
const ABOVE: Record<string, string> = {
  server: "vm",
  rack: "cluster",
  cluster: "zoneDashed",
  vm: "service",
  container: "service",
  workstation: "user",
  switch: "vswitch",
  storage: "db",
  zone: "rack",
  zoneDashed: "zoneDashed",
};
export const aboveType = (type: string) => ABOVE[type] ?? "service";

/**
 * 아래 요소를 upLayer 에 올릴 때 만들 종류. 바로 위면 aboveType, 레이어를 건너뛰면 그 레이어 종류를 따른다
 * (예: 물리 서버 → 서비스 레이어 = 컨테이너 — 가상화 없이 OS 위에 바로 띄우는 Docker).
 */
export function aboveTypeOn(doc: ArchyDoc, lower: ArchyNode, upLayer: string): string {
  const li = layerIndex(doc, lower.layer), ui = layerIndex(doc, upLayer);
  if (ui === li + 1) return aboveType(lower.type);
  switch (layerById(doc, upLayer)?.kind) {
    case "site":
      return "zone";
    case "infra":
      return "server";
    case "virtual":
      return COMPUTE.has(lower.type) ? "vm" : "vswitch";
    case "service":
      return COMPUTE.has(lower.type) ? "container" : "service";
    default:
      return aboveType(lower.type);
  }
}

/** 이 요소 위에 만들 수 있는 레이어들(가까운 것부터) */
export const layersAbove = (doc: ArchyDoc, lowerId: string) => {
  const n = nodeById(doc, lowerId);
  return n ? doc.layers.slice(layerIndex(doc, n.layer) + 1) : [];
};

/**
 * 아래 요소 lowerId 위 레이어(upLayer, 없으면 바로 위)에 같은 자리로 새 요소를 만들고 관계로 잇는다.
 * 위 레이어가 없거나 upLayer 가 아래 요소보다 위가 아니면 무변경.
 */
export function createAbove(doc: ArchyDoc, lowerId: string, upLayer?: string): { doc: ArchyDoc; id: string | null } {
  const lower = nodeById(doc, lowerId);
  if (!lower) return { doc, id: null };
  const up = upLayer ? layerById(doc, upLayer) : doc.layers[layerIndex(doc, lower.layer) + 1];
  if (!up || layerIndex(doc, up.id) <= layerIndex(doc, lower.layer)) return { doc, id: null };
  const type = aboveTypeOn(doc, lower, up.id);
  const b = box(lower);
  const at = typeInfo(type).group ? { x: b.cx, y: b.cy } : { x: lower.x, y: lower.y };
  const added = C.addNode(doc, type, up.id, at);
  let next = added.doc;
  const n = nodeById(next, added.id)!;
  // addNode 는 격자에 맞추므로, 아래 요소와 정확히 같은 자리로 다시 놓는다
  if (typeInfo(type).group && isGroup(lower)) {
    next = C.placeNodes(next, { [n.id]: { x: lower.x, y: lower.y } });
    next = C.resizeNode(next, n.id, lower.w ?? 280, lower.h ?? 180);
  } else if (!typeInfo(type).group) {
    next = C.placeNodes(next, { [n.id]: { x: lower.x, y: lower.y } }, n.id);
  }
  // 같은 이름이 이 레이어에 있으면 번호를 붙인다(한 호스트에 VM 여럿)
  const base = typeInfo(type).group ? lower.name : tr().common.aboveName(typeLabel(type), lower.name);
  const taken = new Set(nodesOfLayer(next, up.id).filter((m) => m.id !== n.id).map((m) => m.name));
  let name = base;
  for (let i = 2; taken.has(name); i++) name = `${base} ${i}`;
  next = C.updateNode(next, n.id, { name });
  next = C.addLink(next, n.id, lower.id, suggestLinkKind(next, nodeById(next, n.id)!, lower)).doc;
  return { doc: next, id: n.id };
}
