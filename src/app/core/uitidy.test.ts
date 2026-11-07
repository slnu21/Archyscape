import { describe, expect, it } from "vitest";
import { stepNode } from "./find";
import { sampleDoc } from "./sample";
import { revealX } from "./viewport";

describe("키보드로 요소 고르기", () => {
  const d = sampleDoc();
  it("읽는 순서 — 위 줄부터, 줄 안에서 왼쪽부터", () => {
    // L1: 라우터·방화벽(위) → PC·코어 스위치 → … 처음 것은 맨 위 줄 왼쪽
    expect(stepNode(d, "L1", null, 1)).toBe("rtr");
    expect(stepNode(d, "L1", "rtr", 1)).toBe("fw");
    expect(stepNode(d, "L1", "rtr", -1)).toBe(stepNode(d, "L1", null, -1));
  });
  it("끝에서 처음으로, 빈 레이어는 null", () => {
    const last = stepNode(d, "L1", null, -1)!;
    expect(stepNode(d, "L1", last, 1)).toBe("rtr");
    expect(stepNode({ ...d, nodes: [] }, "L1", null, 1)).toBeNull();
  });
});

describe("뜬 패널 비키기", () => {
  const v = { x: 0, y: 0, k: 1 };
  it("가려지면 왼쪽으로 옮기고, 보이면 그대로", () => {
    expect(revealX(v, { x0: 100, x1: 250 }, 1000)).toBe(v);
    expect(revealX(v, { x0: 900, x1: 1050 }, 1000).x).toBe(-74);
  });
  it("보이는 폭보다 넓으면 왼쪽 끝을 맞춘다", () => {
    expect(revealX(v, { x0: 500, x1: 2000 }, 1000).x).toBe(-476);
  });
  it("배율을 따른다", () => {
    expect(revealX({ x: 10, y: 0, k: 2 }, { x0: 450, x1: 500 }, 1000).x).toBe(10 + (976 - 1010));
  });
});
