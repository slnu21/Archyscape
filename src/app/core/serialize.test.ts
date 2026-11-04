import { describe, expect, it } from "vitest";
import { blankDoc, sampleDoc } from "./sample";
import { parseDoc, serializeDoc, validate } from "./serialize";

describe("validate", () => {
  it("예제·빈 문서는 유효", () => {
    expect(validate(sampleDoc())).toEqual([]);
    expect(validate(blankDoc())).toEqual([]);
  });
  it("id 중복", () => {
    const d = sampleDoc();
    d.nodes.push({ ...d.nodes[0] });
    expect(validate(d).some((e) => e.includes("id 중복"))).toBe(true);
  });
  it("edge 양 끝은 같은 레이어여야", () => {
    const d = sampleDoc();
    d.edges.push({ id: "bad", from: "user", to: "ws-01", kind: "data" });
    expect(validate(d).some((e) => e.includes("다른 레이어"))).toBe(true);
  });
  it("link 양 끝은 다른 레이어여야", () => {
    const d = sampleDoc();
    d.links.push({ id: "bad", from: "rtr", to: "fw", kind: "uses" });
    expect(validate(d).some((e) => e.includes("같은 레이어"))).toBe(true);
  });
  it("부모는 같은 레이어의 그룹, 순환 금지", () => {
    const d = sampleDoc();
    d.nodes.find((n) => n.id === "fw")!.parent = "ws-01";
    expect(validate(d).some((e) => e.includes("그룹이 아닙니다"))).toBe(true);
    const c = sampleDoc();
    c.nodes.find((n) => n.id === "bldg")!.parent = "z-dc";
    expect(validate(c).some((e) => e.includes("순환"))).toBe(true);
  });
  it("없는 레이어·없는 요소", () => {
    const d = sampleDoc();
    d.nodes[0].layer = "nope";
    d.links.push({ id: "z", from: "ghost", to: "fw", kind: "uses" });
    const errs = validate(d);
    expect(errs.some((e) => e.includes("없는 레이어"))).toBe(true);
    expect(errs.some((e) => e.includes("없는 요소"))).toBe(true);
  });
});

describe("parseDoc", () => {
  it("저장 → 읽기 왕복이 같다", () => {
    const d = sampleDoc();
    const r = parseDoc(serializeDoc(d));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.doc).toEqual(d);
  });
  it("JSON 아님·스키마 다름·레이어 없음은 거절", () => {
    expect(parseDoc("{oops").ok).toBe(false);
    expect(parseDoc(JSON.stringify({ ...sampleDoc(), schema: "archyscape/9.9" })).ok).toBe(false);
    expect(parseDoc(JSON.stringify({ ...sampleDoc(), layers: [] })).ok).toBe(false);
    expect(parseDoc("null").ok).toBe(false);
  });
  it("빠진 배열은 비운 채로 받는다", () => {
    const r = parseDoc(JSON.stringify({ schema: "archyscape/0.1", layers: [{ id: "L0", name: "a", kind: "site" }] }));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.doc.nodes).toEqual([]);
      expect(r.doc.title).toBe("제목 없음");
    }
  });
});
