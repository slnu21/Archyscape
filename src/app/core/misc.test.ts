import { describe, expect, it } from "vitest";
import { toJson, toMarkdown } from "./exporter";
import { createHistory, push, redo, replace, undo, LIMIT } from "./history";
import { newId } from "./query";
import { blankDoc, sampleDoc } from "./sample";
import { flatPath, isoPath, nextStep, resolveStep, stepLayer, stepTouches } from "./scenario";

describe("history", () => {
  it("push·undo·redo", () => {
    let h = createHistory(1);
    h = push(h, 2);
    h = push(h, 3);
    expect(h.present).toBe(3);
    h = undo(h);
    expect(h.present).toBe(2);
    h = redo(h);
    expect(h.present).toBe(3);
    h = undo(undo(h));
    expect(h.present).toBe(1);
    expect(undo(h)).toBe(h);
  });
  it("새로 쌓으면 redo 는 사라지고, 같은 값은 쌓지 않는다", () => {
    let h = push(push(createHistory("a"), "b"), "c");
    h = push(undo(h), "x");
    expect(h.future).toEqual([]);
    expect(redo(h)).toBe(h);
    expect(push(h, h.present)).toBe(h);
  });
  it("replace 는 되돌릴 지점을 늘리지 않는다", () => {
    let h = push(createHistory("a"), "b");
    h = replace(h, "bc");
    h = replace(h, "bcd");
    expect(h.past).toEqual(["a"]);
    expect(undo(h).present).toBe("a");
    expect(replace(h, h.present)).toBe(h);
  });
  it("한도를 넘으면 가장 오래된 것을 버린다", () => {
    let h = createHistory(0);
    for (let i = 1; i <= LIMIT + 10; i++) h = push(h, i);
    expect(h.past).toHaveLength(LIMIT);
    expect(h.past[0]).toBe(10);
  });
});

describe("scenario", () => {
  const doc = sampleDoc();
  it("같은 레이어·레이어 간·없는 요소 판정", () => {
    expect(resolveStep(doc, { from: "ws-01", to: "sw-acc", label: "" }).kind).toBe("same");
    expect(resolveStep(doc, { from: "user", to: "ws-01", label: "" })).toMatchObject({ kind: "cross", fromLayer: "L3", toLayer: "L1" });
    expect(resolveStep(doc, { from: "ghost", to: "ws-01", label: "" }).kind).toBe("invalid");
    expect(resolveStep(doc, { from: "fw", to: "fw", label: "" }).kind).toBe("invalid");
  });
  it("평면 경로는 같은 레이어에서만", () => {
    expect(flatPath(doc, { from: "ws-01", to: "sw-acc", label: "" })).toEqual([[180, 326], [180, 444]]);
    expect(flatPath(doc, { from: "user", to: "ws-01", label: "" })).toBeNull();
  });
  it("투영 경로: 레이어 간은 두 점 직선", () => {
    const iso = { scale: 0.5, gap: 150 };
    expect(isoPath(doc, { from: "user", to: "ws-01", label: "" }, iso)).toHaveLength(2);
    expect(isoPath(doc, { from: "sw-acc", to: "sw-core", label: "" }, iso)).toHaveLength(4);
    expect(isoPath(doc, { from: "ghost", to: "ws-01", label: "" }, iso)).toBeNull();
  });
  it("stepLayer·nextStep", () => {
    expect(stepLayer(doc, { from: "ws-01", to: "sw-acc", label: "" })).toBe("L1");
    expect(stepLayer(doc, { from: "host-01", to: "vm-web", label: "" })).toBe("L2");
    expect(stepLayer(doc, { from: "ghost", to: "vm-web", label: "" })).toBeNull();
    expect(nextStep(3, 0)).toBe(1);
    expect(nextStep(3, 2)).toBeNull();
    expect(nextStep(0, -1)).toBeNull();
  });
  it("stepTouches 는 방향 무관", () => {
    const st = { from: "a", to: "b", label: "" };
    expect(stepTouches(st, "b", "a")).toBe(true);
    expect(stepTouches(st, "a", "c")).toBe(false);
    expect(stepTouches(null, "a", "b")).toBe(false);
  });
});

describe("exporter", () => {
  it("Markdown 에 레이어·id·관계·시나리오가 들어간다", () => {
    const md = toMarkdown(sampleDoc());
    expect(md).toContain("# 본사 IT 인프라 — Archyscape 아키텍처 컨텍스트");
    expect(md).toContain("## L1 · 인프라 장비 (물리 인프라)");
    expect(md).toContain("**ESXi host-01** `host-01` — 서버 · 2U · 256GB · 포함: Rack A · 42U");
    expect(md).toContain("`svc-web` **runs-on** `vm-web`");
    expect(md).toContain("## 시나리오: 사내 로그인 요청");
    expect(md).toContain("1. 임직원 → 개발 PC-07 : 임직원이 PC 브라우저로 포털 접속");
  });
  it("영향 분석 절을 붙일 수 있다", () => {
    const md = toMarkdown(sampleDoc(), { impactOf: "ups-1" });
    expect(md).toContain("## 영향 분석: UPS-1");
    expect(md).toContain("함께 멈추는 요소(10)");
  });
  it("빈 문서도 깨지지 않는다", () => {
    const md = toMarkdown(blankDoc());
    expect(md).toContain("- (비어 있음)");
    expect(md).toContain("- (없음)");
  });
  it("JSON 은 원본 그대로", () => {
    expect(JSON.parse(toJson(sampleDoc()))).toEqual(sampleDoc());
  });
});

describe("newId", () => {
  it("쓰인 id 를 피한다", () => {
    expect(newId(sampleDoc(), "l")).toBe("l-17");
    expect(newId(blankDoc(), "L")).toBe("L-1");
  });
});
