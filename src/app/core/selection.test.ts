import { describe, expect, it } from "vitest";
import { box } from "./geometry";
import { nodeById } from "./query";
import { sampleDoc } from "./sample";
import { alignNodes, copyNodes, deleteMany, distributeNodes, moveMany, nodesInRect, pasteClip, topLevel } from "./selection";
import { validate } from "./serialize";

const doc = sampleDoc();
const N = (d: typeof doc, id: string) => nodeById(d, id)!;

describe("topLevel", () => {
  it("그룹과 자손이 함께면 그룹만, 중복·없는 id 제거", () => {
    expect(topLevel(doc, ["host-01", "rack-a", "rtr", "rtr", "nope"])).toEqual(["rack-a", "rtr"]);
  });
});

describe("nodesInRect", () => {
  it("상자가 다 들어온 같은 레이어 노드만", () => {
    expect(nodesInRect(doc, "L1", { x0: 400, y0: 100, x1: 900, y1: 200 }).sort()).toEqual(["fw", "rtr"]);
    // 거꾸로 그린 사각형도 같다
    expect(nodesInRect(doc, "L1", { x0: 900, y0: 200, x1: 400, y1: 100 }).sort()).toEqual(["fw", "rtr"]);
    expect(nodesInRect(doc, "L1", { x0: 420, y0: 360, x1: 860, y1: 600 })).toEqual(expect.arrayContaining(["rack-a", "host-01", "host-02", "stor-01"]));
  });
});

describe("moveMany", () => {
  it("함께 옮기고, 그룹 자손은 한 번만", () => {
    const d = moveMany(doc, ["rack-a", "host-01", "rtr"], 20, 10);
    expect([N(d, "rack-a").x, N(d, "rack-a").y]).toEqual([450, 380]);
    expect([N(d, "host-01").x, N(d, "host-01").y]).toEqual([550, 445]);
    expect([N(d, "rtr").x, N(d, "rtr").y]).toEqual([520, 160]);
    expect(N(d, "host-01").parent).toBe("rack-a");
  });
  it("그룹 밖으로 나간 일반 노드는 소속이 풀린다", () => {
    const d = moveMany(doc, ["host-01", "host-02"], 0, -200);
    expect(N(d, "host-01").parent).toBeUndefined();
    expect(N(d, "host-02").parent).toBeUndefined();
  });
  it("0 이동은 무변경", () => {
    expect(moveMany(doc, ["rtr"], 0, 0)).toBe(doc);
  });
});

describe("deleteMany", () => {
  it("관계·연결까지 함께 지운다", () => {
    const d = deleteMany(doc, ["sw-core", "fw"]);
    expect(d.nodes.some((n) => n.id === "sw-core" || n.id === "fw")).toBe(false);
    expect(d.edges.some((e) => ["sw-core", "fw"].includes(e.from) || ["sw-core", "fw"].includes(e.to))).toBe(false);
    expect(validate(d)).toEqual([]);
  });
});

describe("copy / paste", () => {
  it("그룹 복사는 자손과 사이 연결까지, 새 id·소속 재연결", () => {
    const clip = copyNodes(doc, ["rack-a"])!;
    expect(clip.nodes.map((n) => n.id).sort()).toEqual(["host-01", "host-02", "rack-a", "stor-01"]);
    expect(clip.edges.map((e) => e.id).sort()).toEqual(["e7", "e8"]);
    const { doc: d, ids } = pasteClip(doc, clip, "L1", 0, 300);
    expect(ids).toHaveLength(1);
    const g = N(d, ids[0]);
    expect(g.type).toBe("rack");
    expect(g.y).toBe(670);
    const kids = d.nodes.filter((n) => n.parent === g.id);
    expect(kids).toHaveLength(3);
    expect(d.edges.length).toBe(doc.edges.length + 2);
    const kidIds = new Set(kids.map((k) => k.id));
    expect(d.edges.filter((e) => kidIds.has(e.from) && kidIds.has(e.to))).toHaveLength(2);
    expect(d.links.length).toBe(doc.links.length);
    expect(validate(d)).toEqual([]);
  });
  it("그룹 안 노드만 복사해 같은 그룹 안에 붙이면 그 그룹에 들어간다", () => {
    const clip = copyNodes(doc, ["host-01"])!;
    const { doc: d, ids } = pasteClip(doc, clip, "L1", 0, 50);
    expect(N(d, ids[0]).parent).toBe("rack-a");
    expect(N(d, ids[0]).name).toBe(N(doc, "host-01").name);
  });
  it("다른 레이어에 같은 자리로 붙인다", () => {
    const clip = copyNodes(doc, ["rtr", "fw"])!;
    const { doc: d, ids } = pasteClip(doc, clip, "L3", 0, 0);
    expect(ids.map((id) => N(d, id).layer)).toEqual(["L3", "L3"]);
    expect([N(d, ids[0]).x, N(d, ids[0]).y]).toEqual([500, 150]);
    expect(d.edges.length).toBe(doc.edges.length + 1); // e3 rtr→fw
    expect(validate(d)).toEqual([]);
  });
  it("빈 선택은 null", () => {
    expect(copyNodes(doc, [])).toBeNull();
  });
});

describe("align / distribute", () => {
  it("왼쪽·위 정렬은 상자 가장자리 기준", () => {
    const d = alignNodes(doc, ["rtr", "fw", "sw-core"], "left");
    expect(new Set(["rtr", "fw", "sw-core"].map((id) => box(N(d, id)).x0)).size).toBe(1);
    expect(box(N(d, "rtr")).x0).toBe(box(N(doc, "rtr")).x0);
    const t = alignNodes(doc, ["rtr", "sw-core"], "top");
    expect(N(t, "sw-core").y).toBe(150);
  });
  it("가로 가운데 정렬은 그룹도 상자 중심으로", () => {
    const d = alignNodes(doc, ["rack-a", "rtr"], "hcenter");
    expect(box(N(d, "rack-a")).cx).toBe(box(N(d, "rtr")).cx);
    // 그룹을 옮기면 자손도 같이
    expect(N(d, "host-01").x - N(doc, "host-01").x).toBe(N(d, "rack-a").x - N(doc, "rack-a").x);
  });
  it("하나면 무변경", () => {
    expect(alignNodes(doc, ["rtr"], "left")).toBe(doc);
  });
  it("분배는 양 끝을 두고 가운데 간격을 고르게", () => {
    const d = distributeNodes(doc, ["ws-01", "rtr", "fw"], "x"); // 180, 500, 760
    expect(N(d, "ws-01").x).toBe(180);
    expect(N(d, "fw").x).toBe(760);
    expect(N(d, "rtr").x).toBe(470);
    expect(distributeNodes(doc, ["rtr", "fw"], "x")).toBe(doc);
  });
});
