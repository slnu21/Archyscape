import { describe, expect, it } from "vitest";
import * as C from "./commands";
import { nodeById } from "./query";
import { blankDoc, sampleDoc } from "./sample";
import { validate } from "./serialize";
import { toMarkdown } from "./exporter";

describe("addNode", () => {
  it("스냅된 위치에, 놓인 곳의 그룹으로 소속", () => {
    const { doc, id } = C.addNode(sampleDoc(), "server", "L1", { x: 604, y: 487 });
    const n = nodeById(doc, id)!;
    expect(n).toMatchObject({ layer: "L1", type: "server", x: 600, y: 490, parent: "rack-a" });
    expect(n.name).toBe("서버 3");
    expect(validate(doc)).toEqual([]);
  });
  it("그룹은 놓은 점이 가운데가 되도록 좌상단·크기", () => {
    const { doc, id } = C.addNode(blankDoc(), "rack", "L1", { x: 300, y: 300 });
    expect(nodeById(doc, id)).toMatchObject({ x: 160, y: 210, w: 280, h: 180 });
    expect(nodeById(doc, id)!.parent).toBeUndefined();
  });
  it("id 는 결정적이고 겹치지 않는다", () => {
    const a = C.addNode(blankDoc(), "vm", "L2", { x: 0, y: 0 });
    const b = C.addNode(a.doc, "vm", "L2", { x: 0, y: 0 });
    expect([a.id, b.id]).toEqual(["vm-1", "vm-2"]);
  });
});

describe("moveBy / placeNodes", () => {
  it("그룹을 옮기면 자손도 같이", () => {
    const d = C.moveBy(sampleDoc(), "rack-a", 100, 0);
    expect(nodeById(d, "rack-a")!.x).toBe(530);
    expect(nodeById(d, "host-01")!.x).toBe(630);
    expect(nodeById(d, "host-01")!.parent).toBe("rack-a");
  });
  it("노드를 그룹 밖으로 빼면 소속이 풀리고, 다른 그룹으로 넣으면 바뀐다", () => {
    const out = C.moveBy(sampleDoc(), "host-01", -400, 0);
    expect(nodeById(out, "host-01")!.parent).toBeUndefined();
    const into = C.moveBy(sampleDoc(), "ws-01", 800, 200); // (980,500) → 전기실은 L0 라 무관, L1 에는 그룹 없음
    expect(nodeById(into, "ws-01")!.parent).toBeUndefined();
    const back = C.moveBy(out, "host-01", 400, 0);
    expect(nodeById(back, "host-01")!.parent).toBe("rack-a");
  });
});

describe("delete", () => {
  it("노드를 지우면 연결·관계·시나리오 단계·자식 소속이 정리된다", () => {
    const d = C.deleteNode(sampleDoc(), "rack-a");
    expect(nodeById(d, "rack-a")).toBeUndefined();
    expect(nodeById(d, "host-01")!.parent).toBeUndefined();
    expect(d.edges.some((e) => e.to === "rack-a")).toBe(false);
    expect(d.links.some((l) => l.from === "rack-a")).toBe(false);
    expect(validate(d)).toEqual([]);
  });
  it("시나리오 단계도 지운다", () => {
    const d = C.deleteNode(sampleDoc(), "sw-acc");
    expect(d.scenarios[0].steps.some((s) => s.from === "sw-acc" || s.to === "sw-acc")).toBe(false);
  });
  it("레이어 삭제는 안의 요소까지, 마지막 레이어는 지우지 않는다", () => {
    const d = C.deleteLayer(sampleDoc(), "L2");
    expect(d.layers.map((l) => l.id)).toEqual(["L0", "L1", "L3"]);
    expect(d.nodes.some((n) => n.layer === "L2")).toBe(false);
    expect(validate(d)).toEqual([]);
    const one = { ...blankDoc(), layers: [blankDoc().layers[0]] };
    expect(C.deleteLayer(one, "L0")).toBe(one);
  });
});

describe("edges / links", () => {
  it("같은 레이어만 연결, 레이어 종류별 기본 종류", () => {
    const d = sampleDoc();
    const ok = C.addEdge(d, "ws-01", "rtr");
    expect(ok.id).not.toBeNull();
    expect(ok.doc.edges.at(-1)!.kind).toBe("network");
    expect(C.addEdge(d, "user", "ws-01").doc).toBe(d);
    expect(C.addEdge(d, "ws-01", "ws-01").doc).toBe(d);
    expect(C.addEdge(d, "sw-acc", "ws-01").doc).toBe(d); // 이미 있음(반대 방향)
  });
  it("관계는 다른 레이어만, 중복 금지", () => {
    const d = sampleDoc();
    expect(C.addLink(d, "svc-web", "host-01", "runs-on").id).not.toBeNull();
    expect(C.addLink(d, "rtr", "fw", "uses").doc).toBe(d);
    expect(C.addLink(d, "svc-web", "vm-web", "runs-on").doc).toBe(d);
  });
  it("삭제", () => {
    expect(C.deleteEdge(sampleDoc(), "e1").edges.some((e) => e.id === "e1")).toBe(false);
    expect(C.deleteLink(sampleDoc(), "l-1").links.some((l) => l.id === "l-1")).toBe(false);
  });
});

describe("layers", () => {
  it("추가·이름·순서", () => {
    const a = C.addLayer(sampleDoc(), "보안 영역", "custom");
    expect(a.doc.layers.at(-1)).toEqual({ id: a.id, name: "보안 영역", kind: "custom" });
    const r = C.updateLayer(a.doc, a.id, { name: "DMZ" });
    expect(r.layers.at(-1)!.name).toBe("DMZ");
    const m = C.moveLayer(r, "L3", 1);
    expect(m.layers.map((l) => l.id).slice(-2)).toEqual([a.id, "L3"]);
    expect(C.moveLayer(m, "L0", -1)).toBe(m);
  });
});

describe("scenarios", () => {
  it("단계 추가·수정·삭제, 없는 요소는 무시", () => {
    let d = C.addScenario(sampleDoc(), "백업").doc;
    const sid = d.scenarios.at(-1)!.id;
    d = C.addStep(d, sid, { from: "host-01", to: "stor-01", label: "스냅샷" });
    d = C.addStep(d, sid, { from: "stor-01", to: "host-02", label: "복제" });
    expect(C.addStep(d, sid, { from: "ghost", to: "fw", label: "x" })).toBe(d);
    d = C.updateStep(d, sid, 1, { label: "복제 완료" });
    expect(d.scenarios.at(-1)!.steps.map((s) => s.label)).toEqual(["스냅샷", "복제 완료"]);
    d = C.removeStep(d, sid, 0);
    expect(d.scenarios.at(-1)!.steps).toHaveLength(1);
    d = C.updateScenario(d, sid, { name: "야간 백업" });
    expect(d.scenarios.at(-1)!.name).toBe("야간 백업");
    expect(C.deleteScenario(d, sid).scenarios.some((s) => s.id === sid)).toBe(false);
  });
});

describe("기타", () => {
  it("updateNode·resizeNode·setTitle", () => {
    const d = C.updateNode(sampleDoc(), "fw", { name: "UTM-1", sub: "FortiGate" });
    expect(nodeById(d, "fw")).toMatchObject({ name: "UTM-1", sub: "FortiGate" });
    expect(C.updateNode(d, "ghost", { name: "x" })).toBe(d);
    const g = C.resizeNode(sampleDoc(), "rack-a", 33, 504);
    expect(nodeById(g, "rack-a")).toMatchObject({ w: 80, h: 500 });
    expect(nodeById(C.resizeNode(g, "fw", 300, 300), "fw")).toMatchObject({ w: 300, h: 300 }); // 일반 카드도 크기를 가진다
    expect(C.resizeNode(g, "ghost", 300, 300)).toBe(g);
    expect(C.setTitle(g, "새 이름").title).toBe("새 이름");
  });
});

describe("moveStep", () => {
  const d0 = sampleDoc();
  const sc = d0.scenarios[0];
  const tos = (d: typeof d0) => d.scenarios[0].steps.map((s) => s.to);
  it("앞으로·뒤로 옮기면 나머지가 밀린다", () => {
    const before = tos(d0);
    const back = C.moveStep(d0, sc.id, 0, 2);
    expect(tos(back)).toEqual([before[1], before[2], before[0], ...before.slice(3)]);
    const front = C.moveStep(d0, sc.id, 3, 1);
    expect(tos(front)).toEqual([before[0], before[3], before[1], before[2], ...before.slice(4)]);
    expect(tos(C.moveStep(back, sc.id, 2, 0))).toEqual(before);
  });
  it("같은 자리·범위 밖·없는 시나리오는 무변경", () => {
    expect(C.moveStep(d0, sc.id, 1, 1)).toBe(d0);
    expect(C.moveStep(d0, sc.id, -1, 0)).toBe(d0);
    expect(C.moveStep(d0, sc.id, 0, sc.steps.length)).toBe(d0);
    expect(C.moveStep(d0, "nope", 0, 1)).toBe(d0);
  });
});

describe("setNodeRef — 다른 저장 파일 연결", () => {
  it("붙이고, 바꾸고, 필드째 뺀다", () => {
    const d0 = sampleDoc();
    const d1 = C.setNodeRef(d0, "rack-a", "racks/rack-a.archyscape");
    expect(nodeById(d1, "rack-a")!.ref).toBe("racks/rack-a.archyscape");
    expect(validate(d1)).toEqual([]);
    expect(C.setNodeRef(d1, "rack-a", "racks/rack-a.archyscape")).toBe(d1);
    const d2 = C.setNodeRef(d1, "rack-a", undefined);
    expect("ref" in nodeById(d2, "rack-a")!).toBe(false);
    expect(C.setNodeRef(d0, "없음", "x")).toBe(d0);
    expect(toMarkdown(d1)).toContain("  - 연결 파일: `racks/rack-a.archyscape`");
  });
  it("빈 글자 ref 는 검증 오류", () => {
    const d = { ...sampleDoc() };
    d.nodes = d.nodes.map((n) => (n.id === "ups-1" ? { ...n, ref: "" } : n));
    expect(validate(d).join()).toContain("ups-1");
  });
});
