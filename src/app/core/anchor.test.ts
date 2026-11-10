import { describe, expect, it } from "vitest";
import { ancestors, anchorAt, anchorDrop, aboveType, aboveTypeOn, createAbove, layersAbove, linked, suggestLinkKind } from "./anchor";
import * as C from "./commands";
import { nodeById } from "./query";
import { sampleDoc } from "./sample";
import { validate } from "./serialize";

const doc = sampleDoc();
const N = (id: string) => nodeById(doc, id)!;

describe("anchorAt", () => {
  it("일반 노드를 그룹보다 먼저", () => {
    expect(anchorAt(doc, "L1", 535, 440)?.id).toBe("host-01");
  });
  it("노드가 없으면 가장 작은 그룹", () => {
    expect(anchorAt(doc, "L1", 450, 380)?.id).toBe("rack-a");
    expect(anchorAt(doc, "L0", 100, 300)?.id).toBe("z-office");
  });
  it("아무것도 없으면 undefined", () => {
    expect(anchorAt(doc, "L1", 5, 5)).toBeUndefined();
  });
});

describe("suggestLinkKind", () => {
  it("규칙", () => {
    expect(suggestLinkKind(doc, N("vm-web"), N("host-01"))).toBe("runs-on");
    expect(suggestLinkKind(doc, N("svc-web"), N("vm-web"))).toBe("runs-on");
    expect(suggestLinkKind(doc, N("host-01"), N("z-dc"))).toBe("located-in");
    expect(suggestLinkKind(doc, N("user"), N("ws-01"))).toBe("uses");
    expect(suggestLinkKind(doc, N("vsw"), N("sw-core"))).toBe("uplink");
    expect(suggestLinkKind(doc, N("vm-db"), N("stor-01"))).toBe("stored-on");
    expect(suggestLinkKind(doc, N("vm-web"), N("rack-a"))).toBe("located-in");
  });
});

describe("anchorDrop", () => {
  it("아래 서버 위에 놓은 VM 은 그 중심으로 스냅되고 runs-on 이 생긴다", () => {
    let d = C.addNode(doc, "vm", "L2", { x: 1020, y: 510 }).doc; // UPS-1 위
    const id = d.nodes.at(-1)!.id;
    d = C.placeNodes(d, { [id]: { x: 760, y: 440 } }, id); // host-02 근처
    const r = anchorDrop(d, id, "L1");
    expect(r.anchor?.id).toBe("host-02");
    expect(r.kind).toBe("runs-on");
    expect(nodeById(r.doc, id)).toMatchObject({ x: 750, y: 435 });
    expect(linked(r.doc, id, "host-02")).toBe(true);
    expect(validate(r.doc)).toEqual([]);
  });
  it("다른 호스트로 옮기면 runs-on 이 새 호스트로 바뀐다(다른 종류 관계는 그대로)", () => {
    const moved = C.placeNodes(doc, { "vm-db": { x: 535, y: 430 } }, "vm-db"); // host-01 위
    const r = anchorDrop(moved, "vm-db", "L1");
    const mine = r.doc.links.filter((l) => l.from === "vm-db").map((l) => `${l.kind}>${l.to}`).sort();
    expect(mine).toEqual(["runs-on>host-01", "stored-on>stor-01"]);
    expect(validate(r.doc)).toEqual([]);
  });
  it("랙이 이미 전산실에 묶여 있으면 랙 안 서버는 전산실과 중복 관계를 만들지 않는다", () => {
    const r = anchorDrop(doc, "host-01", "L0");
    expect(r.anchor?.id).toBe("z-dc");
    expect(r.kind).toBeNull();
    expect(r.doc).toBe(doc);
    expect(ancestors(doc, "host-01")).toEqual(["rack-a"]);
    expect(ancestors(doc, "z-dc")).toEqual(["bldg"]);
  });
  it("이미 관계가 있으면 스냅만", () => {
    const r = anchorDrop(doc, "vm-web", "L1");
    expect(r.anchor?.id).toBe("host-01");
    expect(r.kind).toBeNull();
    expect(r.doc.links.length).toBe(doc.links.length);
  });
  it("참조 레이어가 위거나 같으면 무변경, 아래에 아무것도 없으면 무변경", () => {
    expect(anchorDrop(doc, "host-01", "L2").doc).toBe(doc);
    expect(anchorDrop(doc, "host-01", "L1").doc).toBe(doc);
    const far = C.placeNodes(doc, { "vm-web": { x: 30, y: 650 } });
    expect(anchorDrop(far, "vm-web", "L1").doc).toBe(far);
  });
  it("그룹 위에 놓으면 위치는 그대로, 관계만(서비스 → 클러스터 = runs-on)", () => {
    const d = C.addNode(doc, "service", "L3", { x: 470, y: 600 }).doc; // L2 클러스터 아래쪽 빈 곳
    const id = d.nodes.at(-1)!.id;
    const r = anchorDrop(C.placeNodes(d, { [id]: { x: 470, y: 570 } }), id, "L2");
    expect(r.anchor?.id).toBe("cl");
    expect(nodeById(r.doc, id)).toMatchObject({ x: 470, y: 570 });
    expect(r.kind).toBe("runs-on");
  });
});

describe("createAbove", () => {
  it("서버 위에 VM 을 같은 자리에 만들고 runs-on", () => {
    const r = createAbove(doc, "host-02");
    const n = nodeById(r.doc, r.id!)!;
    expect(n).toMatchObject({ layer: "L2", type: "vm", x: 750, y: 435, parent: "cl", name: "ESXi host-02 위 가상 머신" });
    expect(r.doc.links.at(-1)).toMatchObject({ from: n.id, to: "host-02", kind: "runs-on" });
    expect(validate(r.doc)).toEqual([]);
  });
  it("같은 호스트 위에 또 만들면 번호를 붙인다", () => {
    const a = createAbove(doc, "host-02");
    const b = createAbove(a.doc, "host-02");
    expect(nodeById(b.doc, b.id!)!.name).toBe("ESXi host-02 위 가상 머신 2");
  });
  it("랙 위에 같은 크기의 클러스터", () => {
    const r = createAbove(doc, "rack-a");
    expect(nodeById(r.doc, r.id!)).toMatchObject({ type: "cluster", x: 430, y: 370, w: 420, h: 220, name: "Rack A · 42U" });
    expect(r.doc.links.at(-1)!.kind).toBe("located-in");
  });
  it("맨 위 레이어거나 없는 요소면 무변경", () => {
    expect(createAbove(doc, "svc-web").doc).toBe(doc);
    expect(createAbove(doc, "ghost").doc).toBe(doc);
  });
  it("레이어를 건너뛰어 만들기 — 물리 서버 위 서비스 레이어에 컨테이너(Docker), 관계는 runs-on", () => {
    const r = createAbove(doc, "host-02", "L3");
    const n = nodeById(r.doc, r.id!)!;
    expect(n).toMatchObject({ layer: "L3", type: "container", x: 750, y: 435, name: "ESXi host-02 위 컨테이너" });
    expect(r.doc.links.at(-1)).toMatchObject({ from: n.id, to: "host-02", kind: "runs-on" });
    expect(validate(r.doc)).toEqual([]);
  });
  it("upLayer 가 아래거나 같으면 무변경, 없는 레이어도 무변경", () => {
    expect(createAbove(doc, "vm-web", "L1").doc).toBe(doc);
    expect(createAbove(doc, "vm-web", "L2").doc).toBe(doc);
    expect(createAbove(doc, "vm-web", "없음").doc).toBe(doc);
  });
  it("aboveTypeOn — 바로 위는 aboveType, 건너뛰면 그 레이어 종류", () => {
    const host = nodeById(doc, "host-02")!, sw = nodeById(doc, "sw-core")!;
    expect(aboveTypeOn(doc, host, "L2")).toBe("vm");
    expect(aboveTypeOn(doc, host, "L3")).toBe("container");
    expect(aboveTypeOn(doc, sw, "L3")).toBe("service");
    expect(aboveTypeOn(doc, nodeById(doc, "rack-a")!, "L2")).toBe("cluster");
  });
  it("layersAbove — 가까운 것부터", () => {
    expect(layersAbove(doc, "host-02").map((l) => l.id)).toEqual(["L2", "L3"]);
    expect(layersAbove(doc, "svc-web")).toEqual([]);
  });
  it("aboveType 기본값", () => {
    expect(aboveType("server")).toBe("vm");
    expect(aboveType("router")).toBe("service");
  });
});
