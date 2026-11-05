import { describe, expect, it } from "vitest";
import * as C from "./commands";
import { alignAllDrifts, alignToAnchor, drifts, placementLink } from "./drift";
import { toMarkdown } from "./exporter";
import { box } from "./geometry";
import { nodeById } from "./query";
import { sampleDoc } from "./sample";
import { validate } from "./serialize";

const doc = sampleDoc();
const N = (d: typeof doc, id: string) => nodeById(d, id)!;

describe("placementLink", () => {
  it("자리를 정하는 관계는 우선순위 — runs-on 이 stored-on 보다 먼저", () => {
    let d = C.addLink(doc, "vm-web", "stor-01", "stored-on").doc;
    expect(placementLink(d, "vm-web")?.to).toBe("host-01");
    d = C.deleteLink(d, d.links.find((l) => l.from === "vm-web" && l.kind === "runs-on")!.id);
    expect(placementLink(d, "vm-web")?.to).toBe("stor-01");
  });
  it("관계가 없거나 아래로 가지 않으면 없음", () => {
    expect(placementLink(doc, "z-dc")).toBeUndefined();
    expect(placementLink(doc, "host-01")).toBeUndefined(); // 아래(L0)로 가는 관계 없음 — 랙이 대신 located-in
    expect(placementLink(doc, "rack-a")?.to).toBe("z-dc");
  });
});

describe("drifts", () => {
  it("예제 문서: vm-db 가 host-02 에서 벗어나 있다", () => {
    expect(drifts(doc)).toEqual([{ id: "vm-db", anchor: "host-02", kind: "runs-on" }]);
    expect(drifts(doc, "L1")).toEqual([]);
  });
  it("호스트를 옮기면 그 위의 VM 이 어긋난다", () => {
    const d = C.moveBy(doc, "host-01", 0, -200);
    expect(drifts(d, "L2").map((x) => x.id)).toContain("vm-web");
  });
  it("그룹 앵커는 중심이 그룹 안이면 맞음", () => {
    const d = C.moveBy(doc, "rtr", 40, 0); // 여전히 z-dc 안
    expect(drifts(d, "L1")).toEqual([]);
  });
});

describe("alignToAnchor", () => {
  it("일반 위 일반은 같은 중심으로", () => {
    const d = alignToAnchor(doc, "vm-db");
    expect([N(d, "vm-db").x, N(d, "vm-db").y]).toEqual([N(doc, "host-02").x, N(doc, "host-02").y]);
    // 그 위에 놓여 있던 서비스(svc-db)도 함께 따라온다
    expect([N(d, "svc-db").x, N(d, "svc-db").y]).toEqual([N(d, "vm-db").x, N(d, "vm-db").y]);
    expect(drifts(d)).toEqual([]);
  });
  it("그룹 앵커면 상자 안 가장 가까운 자리로(여백 두고)", () => {
    const d0 = C.placeNodes(doc, { "ups-1": { x: 1045, y: 120 } }, "ups-1"); // z-ups 밖 위쪽
    expect(drifts(d0, "L1").map((x) => x.id)).toEqual(["ups-1"]);
    const d = alignToAnchor(d0, "ups-1");
    const z = box(N(d, "z-ups")), u = box(N(d, "ups-1"));
    expect(u.x0 >= z.x0 && u.x1 <= z.x1 && u.y0 >= z.y0 + 34 && u.y1 <= z.y1).toBe(true);
    expect(N(d, "ups-1").x).toBe(1045); // 가로는 이미 안이라 그대로
  });
  it("그룹은 중심을 맞추고 자손도 함께", () => {
    const d0 = C.moveBy(doc, "rack-a", -400, 0);
    expect(drifts(d0, "L1").map((x) => x.id)).toContain("rack-a");
    const d = alignToAnchor(d0, "rack-a");
    expect(Math.abs(box(N(d, "rack-a")).cx - box(N(d, "z-dc")).cx)).toBeLessThanOrEqual(5);
    expect(N(d, "host-01").x - N(d, "rack-a").x).toBe(N(doc, "host-01").x - N(doc, "rack-a").x);
  });
  it("맞으면 무변경", () => {
    expect(alignToAnchor(doc, "vm-web")).toBe(doc);
    expect(alignToAnchor(doc, "z-dc")).toBe(doc);
  });
});

describe("alignAllDrifts", () => {
  it("아래부터 차례로 — 호스트가 랙 밖이면 호스트 먼저, 그 위 VM·서비스까지 맞는다", () => {
    let d = C.moveBy(doc, "rack-a", -400, 0); // 랙(과 호스트)이 z-dc 밖으로 → 위의 VM 들도 어긋남
    d = C.moveBy(d, "vm-web", 300, 0);
    const before = drifts(d).map((x) => x.id).sort();
    expect(before).toEqual(expect.arrayContaining(["rack-a", "vm-web"]));
    const a = alignAllDrifts(d);
    expect(drifts(a)).toEqual([]);
    expect(validate(a)).toEqual([]);
  });
  it("레이어를 주면 그 레이어만", () => {
    const d = C.moveBy(doc, "rack-a", -400, 0);
    const a = alignAllDrifts(d, "L2");
    expect(drifts(a, "L1").map((x) => x.id)).toContain("rack-a");
  });
});

describe("Markdown 내보내기", () => {
  it("어긋난 요소를 주의 절로", () => {
    expect(toMarkdown(doc)).toContain("- `vm-db` VM db-01 — runs-on `host-02` ESXi host-02 위에 있지 않음");
    expect(toMarkdown(alignAllDrifts(doc))).not.toContain("자리 어긋남");
  });
});
