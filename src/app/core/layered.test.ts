import { describe, expect, it } from "vitest";
import { EXAMPLE_IDS, exampleDoc } from "./examples";
import { escXml, figureSvg, type FigBox, type Figure, layoutLayered, layeredSvg, tint } from "./layered";
import { sampleDoc } from "./sample";
import { SCHEMA, type ArchyDoc, type ArchyNode, type Link } from "./types";

const byId = (f: Figure) => new Map(f.boxes.map((b) => [b.id, b]));
const within = (a: FigBox, b: FigBox, eps = 0.5) => a.x >= b.x - eps && a.x + a.w <= b.x + b.w + eps;
const overlap = (a: FigBox, b: FigBox) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 0.5 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0.5;

/** 같은 레이어에서 겹쳐도 되는 쌍 — 그룹과 그 안의 자손(테두리 포함) */
function nested(doc: ArchyDoc, a: string, b: string): boolean {
  const up = (id: string, anc: string) => {
    for (let n = doc.nodes.find((x) => x.id === id); n?.parent; n = doc.nodes.find((x) => x.id === n!.parent)) if (n.parent === anc) return true;
    return false;
  };
  return up(a, b) || up(b, a);
}

function invariants(doc: ArchyDoc, f: Figure) {
  const ids = f.boxes.map((b) => b.id);
  // 모든 요소가 정확히 한 번
  expect(new Set(ids).size).toBe(ids.length);
  expect([...ids].sort()).toEqual(doc.nodes.map((n) => n.id).sort());
  for (const b of f.boxes) {
    expect(b.w).toBeGreaterThan(0);
    expect(b.h).toBeGreaterThan(0);
    // 자기 레이어 띠 안
    const band = f.bands.find((x) => x.layer === b.layer)!;
    expect(b.y).toBeGreaterThanOrEqual(band.y - 0.5);
    expect(b.y + b.h).toBeLessThanOrEqual(band.y + band.h + 0.5);
    expect(b.x + b.w).toBeLessThanOrEqual(f.w);
  }
  // 같은 레이어에서 그룹·자손 관계가 아니면 겹치지 않는다
  for (let i = 0; i < f.boxes.length; i++)
    for (let j = i + 1; j < f.boxes.length; j++) {
      const a = f.boxes[i], b = f.boxes[j];
      if (a.layer !== b.layer || nested(doc, a.id, b.id)) continue;
      expect(overlap(a, b), `${a.id} × ${b.id}`).toBe(false);
    }
}

const docOf = (nodes: ArchyNode[], links: Link[], layers = ["L0", "L1", "L2"]): ArchyDoc => ({
  schema: SCHEMA,
  title: "t",
  layers: layers.map((id) => ({ id, name: id, kind: "custom" })),
  nodes,
  edges: [],
  links,
  scenarios: [],
});
const card = (id: string, layer: string, x: number, more: Partial<ArchyNode> = {}): ArchyNode => ({ id, layer, type: "server", name: id, x, y: 100, ...more });

describe("layoutLayered — 예제·예시 전부", () => {
  const docs: [string, ArchyDoc][] = [["sample", sampleDoc()], ...EXAMPLE_IDS.map((id): [string, ArchyDoc] => [id, exampleDoc(id, "ko")!])];
  it.each(docs)("%s: 한 번씩 · 띠 안 · 겹침 없음", (_, doc) => invariants(doc, layoutLayered(doc)));
  // 관계 순서는 뜻이 있다(같은 종류면 먼저 만든 것이 받침 — drift.placementLink) — 요소 순서만 섞는다
  it.each(docs)("%s: 같은 문서면 같은 그림, 요소 순서를 섞어도 같다", (_, doc) => {
    const a = figureSvg(layoutLayered(doc));
    expect(figureSvg(layoutLayered(doc))).toBe(a);
    expect(figureSvg(layoutLayered({ ...doc, nodes: [...doc.nodes].reverse() }))).toBe(a);
  });
});

describe("layoutLayered — 예제 문서(본사 IT 인프라)", () => {
  const doc = sampleDoc();
  const f = layoutLayered(doc);
  const B = byId(f);

  it("위 레이어 띠가 위쪽", () => {
    const ys = f.bands.map((b) => b.y);
    expect(ys).toEqual([...ys].sort((a, b) => b - a));
  });

  it("얹힌 요소는 받침 상자 너비 안 — 서비스 ⊂ VM ⊂ 호스트", () => {
    expect(within(B.get("svc-web")!, B.get("vm-web")!)).toBe(true);
    expect(within(B.get("vm-web")!, B.get("host-01")!)).toBe(true);
    expect(within(B.get("vm-app")!, B.get("host-02")!)).toBe(true);
    expect(within(B.get("vm-db")!, B.get("host-02")!)).toBe(true);
  });

  it("VM 이 둘 얹힌 host-02 는 둘의 너비 합 이상", () => {
    const h = B.get("host-02")!, a = B.get("vm-app")!, d = B.get("vm-db")!;
    expect(h.w).toBeGreaterThanOrEqual(a.w + d.w);
  });

  it("같은 레이어 그룹(랙) 안에 자식, 랙은 머리에 이름", () => {
    expect(within(B.get("host-01")!, B.get("rack-a")!)).toBe(true);
    expect(B.get("host-01")!.y).toBeGreaterThan(B.get("rack-a")!.y);
    expect(B.get("rack-a")!.header).toBe(true);
  });

  it("받침 없는 그룹(클러스터·주문 시스템)은 얹힌 자식을 감싸는 테두리", () => {
    for (const [g, kids] of [["cl", ["vm-web", "vm-app", "vm-db"]], ["sys", ["svc-web", "svc-api", "svc-db"]]] as const) {
      const fr = B.get(g)!;
      expect(fr.frame).toBe(true);
      for (const k of kids) expect(within(B.get(k)!, fr)).toBe(true);
    }
  });

  it("레이어를 건너뛴 받침(임직원 → 개발 PC)은 사이 띠(가상화)에 같은 폭의 빈 칸 하나", () => {
    expect(f.slots).toHaveLength(1);
    const s = f.slots[0], u = B.get("user")!, L2 = f.bands.find((b) => b.layer === "L2")!;
    expect([s.from, s.to]).toEqual(["user", "ws-01"]);
    expect([s.x, s.w, s.y, s.h]).toEqual([u.x, u.w, L2.y, L2.h]);
    expect(within(u, B.get("ws-01")!)).toBe(true);
    // 빈 칸은 그 띠의 다른 상자와 겹치지 않는다
    for (const b of f.boxes.filter((x) => x.layer === "L2")) expect(Math.min(s.x + s.w, b.x + b.w) - Math.max(s.x, b.x)).toBeLessThanOrEqual(0.5);
  });

  it("받침이 아닌 관계(VM db → SAN 저장)는 기본 끔, 켜면 점선 + 관계 이름", () => {
    expect(f.wires).toEqual([]);
    const g = layoutLayered(doc, { secondary: true });
    expect(g.wires.some((w) => w.from === "vm-db" && w.to === "stor-01" && w.kind === "stored-on")).toBe(true);
    expect(figureSvg(g)).toContain("저장 위치");
  });

  it("점선 테두리는 종류대로만 — 받침 없는 실선 그룹도 실선", () => {
    const g: ArchyNode = { id: "g", layer: "L1", type: "zone", name: "묶음", x: 0, y: 0, w: 400, h: 200 };
    const d = docOf([card("h", "L0", 100), card("v", "L1", 100, { parent: "g" }), g], [{ id: "l", from: "v", to: "h", kind: "runs-on" }]);
    const b = byId(layoutLayered(d)).get("g")!;
    expect(b.frame).toBe(true);
    expect(b.dashed).toBe(false);
    expect(figureSvg(layoutLayered(d))).not.toContain("stroke-dasharray");
  });

  it("레이어를 숨기면 그 위 요소는 받침의 받침에 얹힌다(가상화를 빼면 서비스가 호스트에)", () => {
    const g = layoutLayered(doc, { layers: ["L0", "L1", "L3"] });
    const G = byId(g);
    expect(G.has("vm-web")).toBe(false);
    expect(within(G.get("svc-web")!, G.get("host-01")!)).toBe(true);
    expect(g.bands.map((b) => b.index)).toEqual([0, 1, 3]);
  });
});

describe("layoutLayered — 경계", () => {
  it("빈 문서도 그린다", () => {
    const f = layoutLayered(docOf([], []));
    expect(f.boxes).toEqual([]);
    expect(f.bands).toHaveLength(3);
    expect(figureSvg(f)).toMatch(/^<svg[\s\S]*<\/svg>$/);
  });

  it("좌우 순서 = 월드 x", () => {
    const f = layoutLayered(docOf([card("b", "L0", 500), card("a", "L0", 100), card("c", "L0", 900)], []));
    const B = byId(f);
    expect(B.get("a")!.x).toBeLessThan(B.get("b")!.x);
    expect(B.get("b")!.x).toBeLessThan(B.get("c")!.x);
  });

  it("아래 상자 글자가 길면 위 상자들이 늘어나 가장자리가 맞는다", () => {
    const doc = docOf([card("h", "L0", 100, { name: "아주아주 긴 이름을 가진 물리 서버 장비" }), card("v1", "L1", 80), card("v2", "L1", 120)], [
      { id: "l1", from: "v1", to: "h", kind: "runs-on" },
      { id: "l2", from: "v2", to: "h", kind: "runs-on" },
    ]);
    const B = byId(layoutLayered(doc));
    const h = B.get("h")!, a = B.get("v1")!, b = B.get("v2")!;
    expect(a.x).toBeCloseTo(h.x);
    expect(b.x + b.w).toBeCloseTo(h.x + h.w);
  });

  it("받침 없는 위 레이어 요소는 따로 뿌리로", () => {
    const f = layoutLayered(docOf([card("h", "L0", 100), card("u", "L2", 600)], []));
    invariants(docOf([card("h", "L0", 100), card("u", "L2", 600)], []), f);
    expect(f.slots).toEqual([]);
  });

  it("관계가 끊겨 있어도(없는 요소를 가리킴) 깨지지 않는다", () => {
    const doc = docOf([card("v", "L1", 100)], [{ id: "l", from: "v", to: "ghost", kind: "runs-on" }]);
    expect(byId(layoutLayered(doc)).has("v")).toBe(true);
  });
});

describe("layoutLayered — 길면 여러 줄로", () => {
  const rows = (f: Figure, ids: string[]) => new Set(ids.map((id) => byId(f).get(id)!.y)).size;
  const many = (prefix: string, layer: string, k: number, more: (i: number) => Partial<ArchyNode>) => Array.from({ length: k }, (_, i) => card(`${prefix}${i}`, layer, 100 + i * 160, more(i)));

  it("랙 안 장비 12개 → 랙 안에서 여러 줄, 폭은 한 줄 한도 안", () => {
    const kids = many("d", "L0", 12, () => ({ parent: "rack" }));
    const doc = docOf([{ id: "rack", layer: "L0", type: "rack", name: "Rack", x: 0, y: 0, w: 2000, h: 200 }, ...kids], [], ["L0"]);
    const f = layoutLayered(doc);
    invariants(doc, f);
    expect(rows(f, kids.map((k) => k.id))).toBeGreaterThan(1);
    expect(byId(f).get("rack")!.w).toBeLessThanOrEqual(800);
    for (const k of kids) expect(within(byId(f).get(k.id)!, byId(f).get("rack")!)).toBe(true);
  });

  it("캔버스에서 두 줄로 놓인 랙 열은 그 두 줄 그대로", () => {
    const a = many("a", "L1", 6, () => ({ y: 100 })), b = many("b", "L1", 6, () => ({ y: 300 }));
    const zone: ArchyNode = { id: "z", layer: "L0", type: "zone", name: "전산실", x: 0, y: 0, w: 1200, h: 400 };
    const doc = docOf([zone, ...a, ...b], [...a, ...b].map((n, i) => ({ id: `l${i}`, from: n.id, to: "z", kind: "located-in" as const })), ["L0", "L1"]);
    const f = layoutLayered(doc);
    invariants(doc, f);
    const B = byId(f);
    expect(new Set(a.map((n) => B.get(n.id)!.y)).size).toBe(1);
    expect(B.get("a0")!.y).toBeLessThan(B.get("b0")!.y);
    for (const n of [...a, ...b]) expect(within(B.get(n.id)!, B.get("z")!)).toBe(true);
  });

  it("안에 구역(위가 빈 것 + 위에 UPS 가 얹힌 것)이 있는 전산실에 랙 열이 얹히면 — 랙은 여러 줄, 구역과 폭을 함께 쓴다", () => {
    const racks = many("r", "L1", 12, () => ({ type: "rack", w: 60, h: 40, x: 0 })).map((n, i) => ({ ...n, x: 100 + (i % 6) * 120, y: i < 6 ? 100 : 300 }));
    const room: ArchyNode = { id: "room", layer: "L0", type: "zone", name: "전산실", x: 0, y: 0, w: 1200, h: 600 };
    const aisle: ArchyNode = { id: "aisle", layer: "L0", type: "zoneDashed", name: "냉복도", x: 100, y: 200, w: 600, h: 60, parent: "room" };
    const power: ArchyNode = { id: "power", layer: "L0", type: "zone", name: "배전실", x: 900, y: 50, w: 200, h: 300, parent: "room" };
    const ups = card("ups", "L1", 1000, { y: 150 });
    const links: Link[] = [...racks.map((r, i) => ({ id: `l${i}`, from: r.id, to: "room", kind: "located-in" as const })), { id: "lu", from: "ups", to: "power", kind: "located-in" }];
    const doc = docOf([room, aisle, power, ...racks, ups], links, ["L0", "L1"]);
    const f = layoutLayered(doc);
    invariants(doc, f);
    const B = byId(f);
    expect(rows(f, racks.map((r) => r.id))).toBe(2);
    expect(within(B.get("ups")!, B.get("power")!)).toBe(true);
    // 랙 칸과 냉복도가 같은 폭을 쓴다 — 냉복도 위에 랙이 있다
    const ov = Math.min(B.get("aisle")!.x + B.get("aisle")!.w, B.get("r0")!.x + B.get("r0")!.w) - Math.max(B.get("aisle")!.x, B.get("r0")!.x);
    expect(ov).toBeGreaterThan(0);
    expect(B.get("room")!.w).toBeLessThan(900);
  });

  it("호스트(카드) 위 VM 은 많아도 한 줄 — 둘째 줄이면 받침에 닿지 않는다", () => {
    const vms = many("v", "L1", 10, () => ({}));
    const doc = docOf([card("h", "L0", 100), ...vms], vms.map((n, i) => ({ id: `l${i}`, from: n.id, to: "h", kind: "runs-on" as const })), ["L0", "L1"]);
    expect(rows(layoutLayered(doc), vms.map((v) => v.id))).toBe(1);
  });
});

describe("figureSvg", () => {
  it("이름의 특수 문자를 이스케이프", () => {
    const svg = layeredSvg(docOf([card("a", "L0", 0, { name: 'R&D <"core">' })], []));
    expect(svg).toContain("R&amp;D &lt;&quot;core&quot;&gt;");
    expect(escXml("<&>")).toBe("&lt;&amp;&gt;");
  });

  it("쓴 아이콘만 defs 에, symbol 이 없으면 아이콘 없이", () => {
    const doc = sampleDoc();
    const plain = layeredSvg(doc);
    expect(plain).not.toContain("<use");
    const svg = layeredSvg(doc, { symbol: (i) => (i === "server" ? `<symbol id="i-server"/>` : undefined) });
    expect(svg).toContain(`<defs><symbol id="i-server"/></defs>`);
    expect(svg).toContain(`href="#i-server"`);
    expect(svg).not.toContain(`href="#i-vm"`);
  });

  it("배경 끄기 · 제목·범례 끄기", () => {
    const doc = sampleDoc();
    expect(layeredSvg(doc)).toContain(`fill="#ffffff"`);
    expect(layeredSvg(doc, { background: false })).not.toContain(`fill="#ffffff"`);
    const f = layoutLayered(doc, { title: false, legend: false });
    expect(f.title).toBeUndefined();
    expect(figureSvg(f)).not.toContain(doc.title);
  });

  it("tint — 흰색과 섞은 불투명 색", () => {
    expect(tint("#000000", 1)).toBe("#000000");
    expect(tint("#000000", 0)).toBe("#ffffff");
    expect(tint("#2f7de1", 0.5)).toBe("#97bef0");
  });
});
