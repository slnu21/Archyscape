import { describe, expect, it } from "vitest";
import { addNode } from "./commands";
import { addCustomNode, addCustomType, customUsage, deleteCustomType, nodeInfo, setNodeCustom, updateCustomType } from "./custom";
import { toMarkdown } from "./exporter";
import { isGroup } from "./geometry";
import { nodeById } from "./query";
import { sampleDoc } from "./sample";
import { parseDoc, serializeDoc, validate } from "./serialize";

const doc = sampleDoc();

describe("addCustomType", () => {
  it("이름·아이콘·글자를 담고 t-N id 를 받는다", () => {
    const r = addCustomType(doc, { label: "  CCTV  ", base: "workstation", icon: "camera", glyph: "" });
    expect(r.id).toBe("t-1");
    expect(r.doc.types).toEqual([{ id: "t-1", label: "CCTV", base: "workstation", icon: "camera" }]);
    expect(addCustomType(r.doc, { label: "PLC", base: "server" }).id).toBe("t-2");
  });
  it("빈 이름은 무변경, 모르는 base 는 메모로, 글자는 2자까지", () => {
    expect(addCustomType(doc, { label: "  ", base: "server" }).doc).toBe(doc);
    const r = addCustomType(doc, { label: "X", base: "nope", glyph: "가나다" });
    expect(r.doc.types![0].base).toBe("note");
    expect(r.doc.types![0].glyph).toBe("가나");
  });
});

describe("addCustomNode / nodeInfo", () => {
  const base = addCustomType(doc, { label: "PLC", base: "server", icon: "chip" });
  it("기본 종류로 놓이고 이름·아이콘만 바뀐다", () => {
    const r = addCustomNode(base.doc, base.id!, "L1", { x: 530, y: 440 });
    const n = nodeById(r.doc, r.id!)!;
    expect(n.type).toBe("server");
    expect(n.custom).toBe("t-1");
    expect(n.name).toBe("PLC 1");
    expect(n.parent).toBe("rack-a"); // 기본 동작(랙에 소속)은 그대로
    expect(nodeInfo(r.doc, n)).toMatchObject({ label: "PLC", icon: "chip" });
    expect(addCustomNode(r.doc, base.id!, "L1", { x: 100, y: 100 }).doc.nodes.at(-1)!.name).toBe("PLC 2");
  });
  it("글자가 있으면 함께, 정의가 없으면 기본 종류로", () => {
    const g = addCustomType(doc, { label: "NAS", base: "storage", glyph: "N" });
    const r = addCustomNode(g.doc, g.id!, "L1", { x: 100, y: 100 });
    expect(nodeInfo(r.doc, nodeById(r.doc, r.id!)!)).toMatchObject({ label: "NAS", icon: "storage", glyph: "N" });
    expect(nodeInfo(doc, { type: "server", custom: "t-99" }).label).toBe("서버");
  });
  it("없는 종류는 무변경", () => {
    expect(addCustomNode(doc, "t-9", "L1", { x: 0, y: 0 }).doc).toBe(doc);
  });
  it("그룹 기본 종류면 그룹으로 동작", () => {
    const g = addCustomType(doc, { label: "건물 동", base: "zone" });
    const r = addCustomNode(g.doc, g.id!, "L0", { x: 300, y: 300 });
    expect(isGroup(nodeById(r.doc, r.id!)!)).toBe(true);
  });
});

describe("updateCustomType", () => {
  const a = addCustomType(doc, { label: "PLC", base: "server", icon: "chip" });
  const placed = addCustomNode(a.doc, a.id!, "L1", { x: 100, y: 100 });
  it("이름·아이콘 바꾸면 놓인 노드에 바로 보인다", () => {
    const d = updateCustomType(placed.doc, a.id!, { label: "제어기", icon: undefined, glyph: "C" });
    const n = nodeById(d, placed.id!)!;
    expect(nodeInfo(d, n)).toMatchObject({ label: "제어기", icon: "server", glyph: "C" });
    expect(n.name).toBe("PLC 1"); // 노드 이름은 사용자가 붙인 것이므로 그대로
  });
  it("base 를 바꾸면 노드 type 도 따라간다", () => {
    const d = updateCustomType(placed.doc, a.id!, { base: "workstation" });
    expect(nodeById(d, placed.id!)!.type).toBe("workstation");
  });
  it("쓰는 노드가 있으면 그룹 ↔ 일반 변경은 거절, 없으면 허용", () => {
    expect(updateCustomType(placed.doc, a.id!, { base: "zone" })).toBe(placed.doc);
    expect(updateCustomType(a.doc, a.id!, { base: "zone" }).types![0].base).toBe("zone");
  });
  it("빈 이름·없는 id 는 무변경", () => {
    expect(updateCustomType(placed.doc, a.id!, { label: " " })).toBe(placed.doc);
    expect(updateCustomType(placed.doc, "t-9", { label: "x" })).toBe(placed.doc);
  });
});

describe("deleteCustomType", () => {
  it("노드는 남기고 기본 종류로 돌아간다", () => {
    const a = addCustomType(doc, { label: "PLC", base: "server" });
    const p = addCustomNode(a.doc, a.id!, "L1", { x: 100, y: 100 });
    expect(customUsage(p.doc, a.id!)).toBe(1);
    const d = deleteCustomType(p.doc, a.id!);
    expect(d.types).toEqual([]);
    const n = nodeById(d, p.id!)!;
    expect(n.custom).toBeUndefined();
    expect(n.name).toBe("PLC 1");
    expect(nodeInfo(d, n).label).toBe("서버");
  });
});

describe("setNodeCustom", () => {
  const a = addCustomType(doc, { label: "PLC", base: "workstation" });
  it("놓인 일반 요소를 사용자 개체로 — type 은 그 기준으로", () => {
    const d = setNodeCustom(a.doc, "host-01", a.id!);
    const n = nodeById(d, "host-01")!;
    expect([n.type, n.custom, n.name, n.parent]).toEqual(["workstation", "t-1", "ESXi host-01", "rack-a"]);
    const back = setNodeCustom(d, "host-01", null);
    expect(nodeById(back, "host-01")!.custom).toBeUndefined();
    expect(nodeById(back, "host-01")!.type).toBe("workstation");
  });
  it("그룹 ↔ 일반이 갈리면·없는 것이면 무변경", () => {
    expect(setNodeCustom(a.doc, "rack-a", a.id!)).toBe(a.doc);
    expect(setNodeCustom(a.doc, "host-01", "t-9")).toBe(a.doc);
    expect(setNodeCustom(a.doc, "nope", a.id!)).toBe(a.doc);
    expect(setNodeCustom(a.doc, "host-01", null)).toBe(a.doc);
  });
});

describe("저장·내보내기", () => {
  it("파일로 저장했다 열어도 종류와 노드가 유지된다", () => {
    const a = addCustomType(doc, { label: "CCTV", base: "workstation", icon: "camera" });
    const p = addCustomNode(a.doc, a.id!, "L1", { x: 100, y: 100 });
    const r = parseDoc(serializeDoc(p.doc));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.doc.types).toEqual(p.doc.types);
      expect(nodeById(r.doc, p.id!)!.custom).toBe("t-1");
    }
  });
  it("types 가 없는 옛 파일도 그대로 열리고 빈 types 는 저장하지 않는다", () => {
    const r = parseDoc(serializeDoc(doc));
    expect(r.ok && r.doc.types).toBeUndefined();
  });
  it("id 중복·빈 이름은 검증 오류", () => {
    const bad = { ...doc, types: [{ id: "rtr", label: "", base: "server" }] };
    const errs = validate(bad);
    expect(errs.some((e) => e.includes("id 중복"))).toBe(true);
    expect(errs.some((e) => e.includes("이름이 비어"))).toBe(true);
  });
  it("Markdown 에 사용자 개체 이름과 기준 종류", () => {
    const a = addCustomType(doc, { label: "CCTV", base: "workstation" });
    const p = addCustomNode(a.doc, a.id!, "L1", { x: 100, y: 100 });
    expect(toMarkdown(p.doc)).toContain("— CCTV (사용자 개체 · 워크스테이션 기준)");
  });
  it("기본 addNode 노드에는 custom 이 없다", () => {
    expect(addNode(doc, "server", "L1", { x: 0, y: 0 }).doc.nodes.at(-1)!.custom).toBeUndefined();
  });
});
