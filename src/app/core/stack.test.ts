import { describe, expect, it } from "vitest";
import { NODE_H, NODE_W } from "./catalog";
import * as C from "./commands";
import { drifts } from "./drift";
import { box, isGroup, type Box } from "./geometry";
import { nodeById } from "./query";
import { sampleDoc } from "./sample";
import { alignAllAndFit, alignAndFit, fitAnchor, fitStack, followersOf, moveWithRiders, newGrowLog, pushApart, settle } from "./stack";
import type { ArchyDoc } from "./types";

const B = (d: ArchyDoc, id: string) => box(nodeById(d, id)!);
const within = (a: Box, b: Box) => a.x0 >= b.x0 && a.y0 >= b.y0 && a.x1 <= b.x1 && a.y1 <= b.y1;
const overlap = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

/** host-01 위(L2)에 VM 을 하나 더 — 같은 자리 + runs-on */
function addVmOn(d: ArchyDoc, host: string): { doc: ArchyDoc; id: string } {
  const h = nodeById(d, host)!;
  const r = C.addNode(d, "vm", "L2", { x: h.x, y: h.y });
  return { doc: C.addLink(r.doc, r.id, host, "runs-on").doc, id: r.id };
}

describe("따라오기", () => {
  it("랙을 옮기면 안의 호스트 위 VM·그 위 서비스까지(어긋난 것은 빼고)", () => {
    const f = followersOf(sampleDoc(), ["rack-a"]);
    expect(f).toEqual(expect.arrayContaining(["vm-web", "svc-web", "vm-app", "svc-api"]));
    expect(f).not.toContain("vm-db"); // 예제에서 vm-db 는 host-02 밖(어긋남)
    expect(f).not.toContain("rack-a");
  });
  it("호스트를 옮기면 VM·서비스가 같은 만큼", () => {
    const d = sampleDoc();
    const n = moveWithRiders(d, ["host-01"], 20, -10);
    for (const id of ["host-01", "vm-web", "svc-web"]) {
      expect(nodeById(n, id)!.x - nodeById(d, id)!.x).toBe(20);
      expect(nodeById(n, id)!.y - nodeById(d, id)!.y).toBe(-10);
    }
    expect(nodeById(n, "vm-app")).toEqual(nodeById(d, "vm-app"));
    expect(drifts(n)).toEqual(drifts(d));
  });
  it("위에 놓인 게 없으면 그것만", () => {
    expect(followersOf(sampleDoc(), ["ups-1"])).toEqual([]);
  });
});

describe("격자·키우기(B안)", () => {
  it("한 호스트에 VM 둘 — 격자로 놓고 호스트가 커진다(가운데 고정)", () => {
    const { doc, id } = addVmOn(sampleDoc(), "host-01");
    const n = fitStack(doc, "host-01");
    const h = nodeById(n, "host-01")!;
    expect([h.x, h.y]).toEqual([530, 435]);
    expect(h.w).toBe(2 * NODE_W + 10 + 20);
    expect(h.h).toBe(Math.ceil((NODE_H + NODE_H + 10) / 10) * 10);
    const hb = B(n, "host-01");
    for (const v of ["vm-web", id]) expect(within(B(n, v), hb)).toBe(true);
    expect(overlap(B(n, "vm-web"), B(n, id))).toBe(false);
    // 이름 줄 아래에
    expect(B(n, "vm-web").y0).toBeGreaterThanOrEqual(hb.y0 + NODE_H);
    // 둘 다 여전히 host-01 위(어긋남 아님)
    expect(drifts(n).map((x) => x.id)).not.toContain(id);
  });
  it("VM 이 옮겨지면 그 위 서비스도 따라온다", () => {
    const { doc } = addVmOn(sampleDoc(), "host-01");
    const n = fitStack(doc, "host-01");
    const vm = nodeById(n, "vm-web")!, svc = nodeById(n, "svc-web")!;
    expect([svc.x, svc.y]).toEqual([vm.x, vm.y]);
  });
  it("다섯 개면 3열 2행", () => {
    let d = sampleDoc();
    for (let i = 0; i < 4; i++) d = addVmOn(d, "host-01").doc;
    const n = fitStack(d, "host-01");
    const vms = n.nodes.filter((m) => m.layer === "L2" && m.type === "vm" && n.links.some((l) => l.from === m.id && l.to === "host-01"));
    expect(vms).toHaveLength(5);
    expect(new Set(vms.map((v) => v.y)).size).toBe(2);
    expect(new Set(vms.map((v) => v.x)).size).toBe(3);
    expect(nodeById(n, "host-01")!.w).toBe(3 * NODE_W + 2 * 10 + 20);
  });
  it("커진 호스트를 랙(부모)이 품고, 랙이 놓인 구역도 넓어진다 — 아래로 연쇄", () => {
    let d = sampleDoc();
    for (let i = 0; i < 8; i++) d = addVmOn(d, "host-01").doc;
    const n = fitStack(d, "host-01");
    expect(within(B(n, "host-01"), B(n, "rack-a"))).toBe(true);
    expect(within(B(n, "rack-a"), B(n, "z-dc"))).toBe(true);
    expect(within(B(n, "z-dc"), B(n, "bldg"))).toBe(true);
    // VM 들이 클러스터 밖으로 나가면 클러스터도 넓어진다(소속 유지)
    for (const v of n.nodes.filter((m) => m.parent === "cl")) expect(within(B(n, v.id), B(n, "cl"))).toBe(true);
    expect(n.nodes.filter((m) => m.type === "vm").every((m) => m.parent === "cl")).toBe(true);
  });
  it("VM 위에 서비스 둘 → VM 이 커지고 → 호스트도 커진다", () => {
    let d = sampleDoc();
    const s = C.addNode(d, "service", "L3", { x: 530, y: 435 });
    d = C.addLink(s.doc, s.id, "vm-web", "runs-on").doc;
    const n = fitStack(d, "vm-web");
    expect(nodeById(n, "vm-web")!.w).toBeGreaterThan(NODE_W);
    expect(within(B(n, "vm-web"), B(n, "host-01"))).toBe(true);
    expect(nodeById(n, "host-01")!.w).toBeGreaterThanOrEqual(nodeById(n, "vm-web")!.w!);
  });
  it("하나뿐이고 들어맞으면 그대로(같은 문서)", () => {
    const d = sampleDoc();
    expect(fitAnchor(d, "host-01")).toBe(d);
    expect(fitStack(d, "host-01")).toBe(d);
    expect(settle(d, "vm-web")).toBe(d);
  });
  it("그룹 앵커는 옮기지 않고 넓히기만", () => {
    const d = sampleDoc();
    // 사무동 구역 오른쪽 끝에 걸친 스위치(중심은 안)
    const z = B(d, "z-office");
    const moved = { ...d, nodes: d.nodes.map((n) => (n.id === "sw-acc" ? { ...n, x: z.x1 - 20 } : n)) };
    const n = fitStack(moved, "z-office");
    expect(nodeById(n, "sw-acc")!.x).toBe(z.x1 - 20);
    expect(within(B(n, "sw-acc"), B(n, "z-office"))).toBe(true);
  });
});

describe("밀어내기 — 커진 카드가 옆 카드와 겹치지 않게", () => {
  /** 같은 레이어 일반 카드끼리 겹침 쌍 */
  const clashes = (d: ArchyDoc, layer: string) => {
    const ns = d.nodes.filter((n) => n.layer === layer && !isGroup(n));
    const out: string[] = [];
    ns.forEach((a, i) => ns.slice(i + 1).forEach((b) => overlap(B(d, a.id), B(d, b.id)) && out.push(`${a.id}/${b.id}`)));
    return out;
  };
  it("host-02 가 커지면 host-01·SAN 을 밀어내고, 랙이 모두 품는다", () => {
    const d = sampleDoc();
    const log = newGrowLog();
    let n = d;
    for (let i = 0; i < 3; i++) n = addVmOn(n, "host-02").doc;
    n = fitStack(n, "host-02", log);
    expect(nodeById(n, "host-02")!.w).toBeGreaterThan(NODE_W);
    expect(clashes(n, "L1")).toEqual([]);
    for (const id of ["host-01", "host-02", "stor-01"]) expect(within(B(n, id), B(n, "rack-a"))).toBe(true);
    expect([...log.grown]).toContain("host-02");
    expect(log.pushed.size).toBeGreaterThan(0);
    // 커진 카드는 가운데 그대로, 밀린 카드는 위 요소와 함께 움직였다
    expect([nodeById(n, "host-02")!.x, nodeById(n, "host-02")!.y]).toEqual([nodeById(d, "host-02")!.x, nodeById(d, "host-02")!.y]);
    for (const p of log.pushed) for (const f of followersOf(d, [p])) {
      expect(nodeById(n, f)!.x - nodeById(d, f)!.x).toBe(nodeById(n, p)!.x - nodeById(d, p)!.x);
    }
  });
  it("겹치지 않으면 아무것도 밀지 않는다", () => {
    const log = newGrowLog();
    const { doc } = addVmOn(sampleDoc(), "ups-1");
    fitStack(doc, "ups-1", log);
    expect(log.pushed.size).toBe(0);
  });
  it("다른 부모(구역)의 카드는 밀지 않는다", () => {
    const d = sampleDoc();
    const n = pushApart({ ...d, nodes: d.nodes.map((m) => (m.id === "ups-1" ? { ...m, w: 1200, h: 800 } : m)) }, "ups-1");
    expect(nodeById(n, "host-01")).toEqual(nodeById(d, "host-01"));
  });
  it("연쇄 — 민 카드가 또 다른 카드와 겹치면 그것도 민다", () => {
    let d = sampleDoc();
    // 같은 부모(없음)에 세로로 붙은 카드 셋, 첫째를 키운다 — 덜 겹친 축(세로)으로 b 를, 그 b 가 c 를 민다
    for (const [id, y] of [["a", 900], ["b", 970], ["c", 1040]] as const) d = { ...d, nodes: [...d.nodes, { id, layer: "L3", type: "web", name: id, x: 100, y }] };
    const n = pushApart({ ...d, nodes: d.nodes.map((m) => (m.id === "a" ? { ...m, h: 200 } : m)) }, "a");
    expect(clashes(n, "L3").filter((p) => /^[abc]\//.test(p))).toEqual([]);
    expect(nodeById(n, "a")!.y).toBe(900);
    expect(nodeById(n, "c")!.y).toBeGreaterThan(1040);
    expect(nodeById(n, "c")!.x).toBe(100);
  });
});

describe("앵커에 맞추기 + 격자", () => {
  it("어긋난 vm-db 를 맞추면 host-02 위에서 vm-app 과 나란히", () => {
    const n = alignAndFit(sampleDoc(), "vm-db");
    expect(drifts(n)).toEqual([]);
    expect(overlap(B(n, "vm-db"), B(n, "vm-app"))).toBe(false);
    expect(within(B(n, "vm-db"), B(n, "host-02"))).toBe(true);
  });
  it("모두 맞추기도 같다", () => {
    const n = alignAllAndFit(sampleDoc());
    expect(drifts(n)).toEqual([]);
    expect(overlap(B(n, "vm-db"), B(n, "vm-app"))).toBe(false);
  });
});

describe("카드 크기", () => {
  it("왼쪽 위 고정, 기본보다 작게는 안 됨, 기본이면 w·h 없음", () => {
    const d = sampleDoc();
    const b0 = B(d, "ups-1");
    const n = C.resizeNode(d, "ups-1", 200, 100);
    expect(B(n, "ups-1").x0).toBe(b0.x0);
    expect(B(n, "ups-1").y0).toBe(b0.y0);
    expect(nodeById(n, "ups-1")).toMatchObject({ w: 200, h: 100 });
    const back = C.resizeNode(n, "ups-1", 10, 10);
    expect(nodeById(back, "ups-1")!.w).toBeUndefined();
    expect(B(back, "ups-1")).toEqual(b0);
  });
});
