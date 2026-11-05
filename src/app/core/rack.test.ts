import { describe, expect, it } from "vitest";
import * as C from "./commands";
import { nodeById } from "./query";
import { autoPlace, isFree, lowestFree, rackOf, rackProblems, setRackUnits, setU, uLabel } from "./rack";
import { sampleDoc } from "./sample";
import { copyNodes, pasteClip } from "./selection";
import { parseDoc, serializeDoc, validate } from "./serialize";

const doc = sampleDoc();
const U = (d: typeof doc, id: string) => nodeById(d, id)!.u;

describe("자동 배치", () => {
  it("아래부터 종류별 기본 높이로 쌓는다(서버 2U·스토리지 4U)", () => {
    const d = autoPlace(doc, "rack-a");
    expect(U(d, "host-01")).toEqual({ pos: 1, size: 2 });
    expect(U(d, "host-02")).toEqual({ pos: 3, size: 2 });
    expect(U(d, "stor-01")).toEqual({ pos: 5, size: 4 });
    expect(rackProblems(d, "rack-a")).toEqual([]);
    expect(validate(d)).toEqual([]);
  });
  it("이미 놓인 장비는 그대로 두고 빈자리에", () => {
    const d0 = setU(doc, "host-01", { pos: 2, size: 2 });
    const d = autoPlace(d0, "rack-a");
    expect(U(d, "host-01")).toEqual({ pos: 2, size: 2 });
    expect(U(d, "host-02")).toEqual({ pos: 4, size: 2 }); // U1 은 2U 가 안 들어감
  });
});

describe("setU", () => {
  const d = autoPlace(doc, "rack-a");
  it("겹치거나 랙 밖이면 거절", () => {
    expect(setU(d, "host-01", { pos: 4, size: 2 })).toBe(d); // host-02(3–4)와 겹침
    expect(setU(d, "host-01", { pos: 42, size: 2 })).toBe(d);
    expect(setU(d, "host-01", { pos: 0, size: 1 })).toBe(d);
    expect(setU(d, "host-01", { pos: 1.5, size: 1 })).toBe(d);
  });
  it("빈자리면 옮기고, null 이면 뺀다", () => {
    const m = setU(d, "host-01", { pos: 20, size: 2 });
    expect(U(m, "host-01")).toEqual({ pos: 20, size: 2 });
    expect(U(setU(m, "host-01", null), "host-01")).toBeUndefined();
  });
  it("랙 밖 장비는 무변경", () => {
    expect(setU(doc, "rtr", { pos: 1, size: 1 })).toBe(doc);
    expect(rackOf(doc, "rtr")).toBeUndefined();
    expect(rackOf(doc, "host-01")?.id).toBe("rack-a");
  });
});

describe("빈자리", () => {
  it("isFree·lowestFree", () => {
    const d = autoPlace(doc, "rack-a");
    expect(isFree(d, "rack-a", 9, 1)).toBe(true);
    expect(isFree(d, "rack-a", 8, 1)).toBe(false);
    expect(isFree(d, "rack-a", 3, 2, "host-02")).toBe(true); // 자기 자리
    expect(lowestFree(d, "rack-a", 3)).toBe(9);
    expect(lowestFree(setRackUnits(d, "rack-a", 10), "rack-a", 3)).toBeNull();
  });
});

describe("랙 높이", () => {
  it("놓인 장비 맨 위보다 낮출 수 없고 60U 까지", () => {
    const d = autoPlace(doc, "rack-a"); // 맨 위 U8
    expect(nodeById(setRackUnits(d, "rack-a", 4), "rack-a")!.units).toBe(8);
    expect(nodeById(setRackUnits(d, "rack-a", 99), "rack-a")!.units).toBe(60);
    expect(setRackUnits(d, "rack-a", 42)).toBe(d);
    expect(setRackUnits(d, "host-01", 10)).toBe(d);
  });
  it("손으로 고친 파일의 겹침·벗어남을 찾는다", () => {
    const d = { ...doc, nodes: doc.nodes.map((n) => (n.id === "host-01" ? { ...n, u: { pos: 1, size: 3 } } : n.id === "host-02" ? { ...n, u: { pos: 3, size: 2 } } : n.id === "stor-01" ? { ...n, u: { pos: 41, size: 4 } } : n)) };
    expect(rackProblems(d, "rack-a")).toEqual([
      { id: "host-01", kind: "overlap", with: "host-02" },
      { id: "stor-01", kind: "out" },
    ]);
  });
});

describe("랙을 떠나면 U 가 빠진다", () => {
  const d = autoPlace(doc, "rack-a");
  it("랙 밖으로 끌면", () => {
    const m = C.moveBy(d, "host-01", -400, 0);
    expect(nodeById(m, "host-01")!.parent).toBeUndefined();
    expect(U(m, "host-01")).toBeUndefined();
  });
  it("랙 안에서 움직이면 유지", () => {
    expect(U(C.moveBy(d, "host-01", 10, 0), "host-01")).toEqual({ pos: 1, size: 2 });
  });
  it("장비만 복사해 붙이면 U 없이, 랙째 복사하면 유지", () => {
    const one = pasteClip(d, copyNodes(d, ["host-01"])!, "L1", 0, 50);
    expect(U(one.doc, one.ids[0])).toBeUndefined();
    const whole = pasteClip(d, copyNodes(d, ["rack-a"])!, "L1", 0, 300);
    const kids = whole.doc.nodes.filter((n) => n.parent === whole.ids[0]);
    expect(kids.map((k) => k.u?.pos).sort()).toEqual([1, 3, 5]);
  });
});

describe("저장·검증·표시", () => {
  it("저장했다 열어도 같고, 잘못된 값은 검증 오류", () => {
    const d = setRackUnits(autoPlace(doc, "rack-a"), "rack-a", 24);
    const r = parseDoc(serializeDoc(d));
    expect(r.ok && nodeById(r.doc, "host-02")!.u).toEqual({ pos: 3, size: 2 });
    expect(r.ok && nodeById(r.doc, "rack-a")!.units).toBe(24);
    const bad = { ...doc, nodes: doc.nodes.map((n) => (n.id === "host-01" ? { ...n, u: { pos: 0, size: 2 } } : n.id === "rack-a" ? { ...n, units: -1 } : n)) };
    expect(validate(bad).filter((e) => e.includes("U 위치") || e.includes("랙 높이"))).toHaveLength(2);
  });
  it("uLabel", () => {
    expect(uLabel({ pos: 12, size: 1 })).toBe("U12");
    expect(uLabel({ pos: 12, size: 2 })).toBe("U12–13");
  });
});
