import { describe, expect, it } from "vitest";
import { arrangeGrid, arrangeInside, canArrangeInside, gridCols } from "./arrange";
import { box } from "./geometry";
import { nodeById } from "./query";
import { sampleDoc } from "./sample";
import { validate } from "./serialize";
import type { ArchyDoc, ArchyNode } from "./types";

const overlaps = (doc: ArchyDoc, ids: string[]) => {
  const bs = ids.map((id) => box(nodeById(doc, id)!));
  return bs.some((a, i) => bs.some((b, j) => i < j && a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1));
};

/** 랙 안에 서버 7개를 아무렇게나(겹치게) */
function messy(): ArchyDoc {
  const d = sampleDoc();
  const extra: ArchyNode[] = Array.from({ length: 5 }, (_, i) => ({ id: `srv${i}`, layer: "L1", type: "server", name: `서버 ${i}`, x: 470 + i * 13, y: 450 + (i % 2) * 9, parent: "rack-a" }));
  return { ...d, nodes: [...d.nodes, ...extra] };
}

describe("자동 정리", () => {
  it("열 수 — 가로가 조금 넓게", () => {
    expect([1, 2, 4, 7, 12].map(gridCols)).toEqual([2, 2, 3, 4, 5]);
  });

  it("그룹 안 정리 — 겹치던 것이 격자로, 그룹 안에, 그룹은 거기에 맞춤", () => {
    const d = messy();
    const ids = d.nodes.filter((n) => n.parent === "rack-a").map((n) => n.id);
    expect(overlaps(d, ids)).toBe(true);
    const r = arrangeInside(d, "rack-a");
    expect(overlaps(r, ids)).toBe(false);
    const g = box(nodeById(r, "rack-a")!);
    for (const id of ids) {
      const b = box(nodeById(r, id)!);
      expect(b.x0 >= g.x0 && b.x1 <= g.x1 && b.y0 >= g.y0 + 30 && b.y1 <= g.y1).toBe(true);
      expect(nodeById(r, id)!.parent).toBe("rack-a");
    }
    expect(validate(r)).toEqual([]);
  });

  it("위에 올라앉은 VM 은 호스트를 따라간다", () => {
    const d = messy();
    const before = { h: nodeById(d, "host-02")!, v: nodeById(d, "vm-app")! };
    const r = arrangeInside(d, "rack-a");
    const h = nodeById(r, "host-02")!, v = nodeById(r, "vm-app")!;
    expect(v.x - before.v.x).toBe(h.x - before.h.x);
    expect(v.y - before.v.y).toBe(h.y - before.h.y);
  });

  it("고른 요소 격자 — 같은 레이어 둘 이상만, 겹치지 않게, 읽는 순서", () => {
    const d = sampleDoc();
    const ids = ["rtr", "fw", "sw-core", "ws-01", "sw-acc", "ups-1"];
    const r = arrangeGrid(d, ids);
    expect(overlaps(r, ids)).toBe(false);
    // 맨 위 줄 왼쪽(ws-01 이 가장 왼쪽 위 줄은 아님 — 라우터가 먼저)
    expect(box(nodeById(r, "rtr")!).y0).toBeLessThanOrEqual(box(nodeById(r, "ups-1")!).y0);
    expect(arrangeGrid(d, ["rtr"])).toBe(d);
    expect(arrangeGrid(d, ["rtr", "vm-web"])).toBe(d); // 레이어가 다르면 안 함
  });

  it("정리할 것이 있나", () => {
    expect(canArrangeInside(sampleDoc(), "rack-a")).toBe(true);
    expect(canArrangeInside(sampleDoc(), "host-01")).toBe(false);
    expect(arrangeInside(sampleDoc(), "host-01")).toEqual(sampleDoc());
  });
});
