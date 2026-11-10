// 병렬 갈래(Step.also) — 모델·명령·기록·떼어 내기·읽기
import { describe, expect, it } from "vitest";
import { addBranch, addScenario, addStep, deleteNode, removeBranch } from "./commands";
import { warnings } from "../cli/commands";
import { toMarkdown } from "./exporter";
import { extractDetail } from "./extract";
import { recordBranch, recordPick } from "./record";
import { branchesOf, offLayerBranches, pulseHits, stepTouches } from "./scenario";
import { sampleDoc } from "./sample";
import { parseDoc, serializeDoc } from "./serialize";
import type { ArchyDoc, Step } from "./types";

const step = (d: ArchyDoc, sc: string, i: number) => d.scenarios.find((s) => s.id === sc)!.steps[i];

/** 시나리오 하나에 sw-core → host-01 단계 하나 */
function withStep() {
  const r = addScenario(sampleDoc());
  return { doc: addStep(r.doc, r.id, { from: "sw-core", to: "host-01", label: "" }), sc: r.id };
}

describe("갈래 읽기", () => {
  const st: Step = { from: "a", to: "b", label: "", also: [{ from: "a", to: "c" }] };
  it("branchesOf — 주 갈래가 먼저", () => {
    expect(branchesOf(st)).toEqual([{ from: "a", to: "b" }, { from: "a", to: "c" }]);
    expect(branchesOf({ from: "a", to: "b", label: "" })).toEqual([{ from: "a", to: "b" }]);
  });
  it("stepTouches — 동시 갈래가 지나는 선도 강조", () => {
    expect(stepTouches(st, "c", "a")).toBe(true);
    expect(stepTouches(st, "b", "c")).toBe(false);
  });
  it("pulseHits — 주 갈래가 도착하면 갈래 도착지도 함께", () => {
    expect(pulseHits(st, "b", "c")).toBe(true);
    expect(pulseHits(st, "b", "b")).toBe(true);
    expect(pulseHits(st, null, "c")).toBe(false);
    // 주 도착지가 아닌 깜빡임(기록 중 등)은 그 요소만
    expect(pulseHits(st, "x", "c")).toBe(false);
  });
  it("offLayerBranches — 보이는 레이어 밖으로 가는 갈래를 레이어별로 센다", () => {
    const d = sampleDoc();
    const s: Step = { from: "sw-core", to: "host-01", label: "", also: [{ from: "sw-core", to: "vm-web" }, { from: "sw-core", to: "host-02" }, { from: "sw-core", to: "svc-web" }] };
    expect([...offLayerBranches(d, s, "L1")]).toEqual([["L2", 1], ["L3", 1]]);
    expect(offLayerBranches(d, { from: "a", to: "b", label: "" }, "L1").size).toBe(0);
  });
});

describe("갈래 명령", () => {
  it("addBranch — 더하고, 같은 갈래·주 갈래·없는 요소·제자리는 무변경", () => {
    const { doc, sc } = withStep();
    const d1 = addBranch(doc, sc, 0, { from: "sw-core", to: "host-02" });
    expect(step(d1, sc, 0).also).toEqual([{ from: "sw-core", to: "host-02" }]);
    expect(addBranch(d1, sc, 0, { from: "sw-core", to: "host-02" })).toBe(d1);
    expect(addBranch(d1, sc, 0, { from: "sw-core", to: "host-01" })).toBe(d1);
    expect(addBranch(d1, sc, 0, { from: "sw-core", to: "없음" })).toBe(d1);
    expect(addBranch(d1, sc, 0, { from: "sw-core", to: "sw-core" })).toBe(d1);
    expect(addBranch(d1, sc, 5, { from: "sw-core", to: "fw" })).toBe(d1);
  });
  it("removeBranch — 마지막 갈래를 빼면 also 가 사라진다", () => {
    const { doc, sc } = withStep();
    const d1 = addBranch(addBranch(doc, sc, 0, { from: "sw-core", to: "host-02" }), sc, 0, { from: "sw-core", to: "fw" });
    const d2 = removeBranch(d1, sc, 0, 0);
    expect(step(d2, sc, 0).also).toEqual([{ from: "sw-core", to: "fw" }]);
    const d3 = removeBranch(d2, sc, 0, 0);
    expect("also" in step(d3, sc, 0)).toBe(false);
    expect(removeBranch(d3, sc, 0, 0)).toBe(d3);
  });
  it("deleteNode — 갈래만 지나는 요소를 지우면 그 갈래만 빠진다", () => {
    const { doc, sc } = withStep();
    const d1 = addBranch(addBranch(doc, sc, 0, { from: "sw-core", to: "host-02" }), sc, 0, { from: "sw-core", to: "fw" });
    const d2 = deleteNode(d1, "host-02");
    expect(step(d2, sc, 0).also).toEqual([{ from: "sw-core", to: "fw" }]);
    const d3 = deleteNode(d2, "fw");
    expect(step(d3, sc, 0)).toEqual({ from: "sw-core", to: "host-01", label: "" });
    // 주 갈래 요소를 지우면 단계째
    expect(deleteNode(d1, "host-01").scenarios.find((s) => s.id === sc)!.steps).toEqual([]);
  });
});

describe("기록 — Shift+고르기 = 같은 출발점 갈래", () => {
  it("요소를 Shift 로 고르면 마지막 단계 출발점에서 갈래, 다음 출발점은 그대로", () => {
    const { doc, sc } = withStep();
    const r = recordBranch(doc, sc, "host-01", { type: "node", id: "host-02" });
    expect(r.added).toBe(true);
    expect(r.last).toBe("host-01");
    expect(step(r.doc, sc, 0).also).toEqual([{ from: "sw-core", to: "host-02" }]);
    // 이어서 보통 고르기는 주 갈래 끝(host-01)에서
    const r2 = recordPick(r.doc, sc, r.last, { type: "node", id: "vm-web" });
    expect(step(r2.doc, sc, 1)).toMatchObject({ from: "host-01", to: "vm-web" });
  });
  it("연결은 한쪽 끝이 출발점일 때만, 아니면 그대로", () => {
    const d = sampleDoc();
    const e = d.edges.find((x) => x.from === "sw-core" || x.to === "sw-core")!;
    const other = e.from === "sw-core" ? e.to : e.from;
    const { doc, sc } = withStep();
    const r = recordBranch(doc, sc, "host-01", { type: "edge", id: e.id });
    if (other === "host-01") expect(r.added).toBe(false);
    else expect(step(r.doc, sc, 0).also).toEqual([{ from: "sw-core", to: other }]);
    const far = d.edges.find((x) => x.from !== "sw-core" && x.to !== "sw-core")!;
    expect(recordBranch(doc, sc, "host-01", { type: "edge", id: far.id }).added).toBe(false);
  });
  it("단계가 없으면 보통 고르기와 같다", () => {
    const r = addScenario(sampleDoc());
    expect(recordBranch(r.doc, r.id, null, { type: "node", id: "user" })).toEqual(recordPick(r.doc, r.id, null, { type: "node", id: "user" }));
  });
});

describe("떼어 내기·파일", () => {
  it("상세 파일로 떼어 내면 갈래도 옮긴 요소 → 받침으로, 주 갈래와 겹치면 뺀다", () => {
    const { doc, sc } = withStep();
    const d1 = addBranch(addBranch(doc, sc, 0, { from: "sw-core", to: "host-02" }), sc, 0, { from: "sw-core", to: "fw" });
    const r = extractDetail(d1, "rack-a")!;
    // host-01·host-02 → rack-a 로 바뀌어 host-02 갈래는 주 갈래와 같아져 빠지고 fw 만 남는다
    expect(step(r.parent, sc, 0)).toMatchObject({ from: "sw-core", to: "rack-a", also: [{ from: "sw-core", to: "fw" }] });
  });
  it("읽을 때 모양이 틀린 also 는 버린다(fail-soft), 맞으면 그대로 왕복", () => {
    const { doc, sc } = withStep();
    const d1 = addBranch(doc, sc, 0, { from: "sw-core", to: "host-02" });
    const back = parseDoc(serializeDoc(d1));
    expect(back.ok && step(back.doc, sc, 0).also).toEqual([{ from: "sw-core", to: "host-02" }]);
    const raw = JSON.parse(serializeDoc(d1));
    raw.scenarios.at(-1).steps[0].also = "망가짐";
    const bad = parseDoc(JSON.stringify(raw));
    expect(bad.ok && "also" in step(bad.doc, sc, 0)).toBe(false);
    raw.scenarios.at(-1).steps[0].also = [{ from: 1, to: "x" }, { from: "sw-core", to: "fw", extra: 1 }];
    const mixed = parseDoc(JSON.stringify(raw));
    expect(mixed.ok && step(mixed.doc, sc, 0).also).toEqual([{ from: "sw-core", to: "fw" }]);
  });
});

describe("내보내기·CLI", () => {
  it("Markdown(AI 컨텍스트)에 동시 갈래 줄", () => {
    const { doc, sc } = withStep();
    const md = toMarkdown(addBranch(doc, sc, 0, { from: "sw-core", to: "host-02" }));
    expect(md).toContain("1. 코어 스위치 → ESXi host-01");
    expect(md).toContain("   - 동시에: 코어 스위치 → ESXi host-02");
  });
  it("CLI validate — 그릴 수 없는 갈래를 경고", () => {
    const { doc, sc } = withStep();
    const bad: ArchyDoc = { ...doc, scenarios: doc.scenarios.map((s) => (s.id === sc ? { ...s, steps: [{ ...s.steps[0], also: [{ from: "sw-core", to: "없음" }] }] } : s)) };
    expect(warnings(bad).some((w) => w.includes("동시 갈래") && w.includes("없음"))).toBe(true);
    expect(warnings(doc).some((w) => w.includes("동시 갈래"))).toBe(false);
  });
});
