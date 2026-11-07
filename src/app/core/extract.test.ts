import { describe, expect, it } from "vitest";
import { canExtract, extractDetail, extractSet } from "./extract";
import { nodeById } from "./query";
import { sampleDoc } from "./sample";
import { validate } from "./serialize";

describe("상세 파일로 떼어 내기", () => {
  const doc = sampleDoc();

  it("고른 랙 + 안의 장비 + 그 위에 올라앉은 VM·서비스까지(세로로 통째)", () => {
    expect([...extractSet(doc, "rack-a")].sort()).toEqual(["host-01", "host-02", "rack-a", "stor-01", "svc-api", "svc-db", "svc-web", "vm-app", "vm-db", "vm-web"].sort());
  });

  it("원래 문서: 옮긴 것은 빠지고 랙은 남는다, 경계를 넘는 같은 레이어 선은 랙으로 다시 잇는다(하나로)", () => {
    const r = extractDetail(doc, "rack-a")!;
    expect(nodeById(r.parent, "rack-a")).toBeTruthy();
    expect(nodeById(r.parent, "host-01")).toBeUndefined();
    expect(nodeById(r.parent, "vm-web")).toBeUndefined();
    // 코어 스위치 → host-01·02 두 선이 코어 스위치 → 랙 하나로
    const toRack = r.parent.edges.filter((e) => e.to === "rack-a" && e.from === "sw-core");
    expect(toRack).toHaveLength(1);
    expect(r.rewired.edges).toBe(2);
    // UPS → 랙 전원선은 그대로
    expect(r.parent.edges.some((e) => e.id === "e9")).toBe(true);
    // 다른 레이어(vSwitch → VM, 임직원 → 웹 포털)는 랙으로 이을 수 없어 끊고 알린다
    expect(r.cut.edges.map((e) => e.id).sort()).toEqual(["e10", "e11", "e12", "e13"]);
    expect(validate(r.parent)).toEqual([]);
  });

  it("상세 문서: 같은 레이어 구성, 옮긴 요소·안쪽 선·관계, 밖 그룹 소속은 뗀다", () => {
    const r = extractDetail(doc, "rack-a")!;
    expect(r.child.title).toBe("Rack A · 42U");
    expect(r.child.layers.map((l) => l.id)).toEqual(doc.layers.map((l) => l.id));
    expect(r.child.nodes).toHaveLength(10);
    expect(nodeById(r.child, "vm-web")!.parent).toBeUndefined(); // 클러스터(cl)는 원래 문서에 남음
    expect(nodeById(r.child, "host-01")!.parent).toBe("rack-a");
    expect(r.child.edges.map((e) => e.id).sort()).toEqual(["e14", "e15", "e7", "e8"]);
    expect(r.child.links.map((l) => l.id).sort()).toEqual(["l-2", "l-3", "l-4", "l-6", "l-7", "l-8", "l-9"]);
    expect(validate(r.child)).toEqual([]);
  });

  it("시나리오: 원래 문서에서는 옮긴 곳이 랙 하나로, 상세 문서에는 안쪽 단계만", () => {
    const r = extractDetail(doc, "rack-a")!;
    const s1 = r.parent.scenarios.find((s) => s.id === "s1")!;
    expect(s1.steps.map((s) => `${s.from}>${s.to}`)).toEqual(["user>ws-01", "ws-01>sw-acc", "sw-acc>sw-core", "sw-core>rack-a"]);
    const c1 = r.child.scenarios.find((s) => s.id === "s1")!;
    expect(c1.steps[0]).toMatchObject({ from: "host-01", to: "vm-web" });
  });

  it("밖의 위 요소가 옮긴 것에 의존하면 고른 요소에 의존하도록 잇는다", () => {
    const d = { ...doc, links: [...doc.links, { id: "l-x", from: "user", to: "vm-web", kind: "uses" as const }] };
    const r = extractDetail(d, "rack-a")!;
    expect(r.parent.links.find((l) => l.id === "l-x")).toMatchObject({ from: "user", to: "rack-a" });
    expect(r.rewired.links).toBe(1);
    expect(validate(r.parent)).toEqual([]);
  });

  it("떼어 낼 만한가 / 없는 요소", () => {
    expect(canExtract(doc, "rack-a")).toBe(true);
    expect(canExtract(doc, "ups-1")).toBe(false); // 그룹도 아니고 위에 쌓인 것도 없다
    expect(canExtract(doc, "host-01")).toBe(true); // 위에 VM
    expect(extractDetail(doc, "없음")).toBeNull();
  });
});
