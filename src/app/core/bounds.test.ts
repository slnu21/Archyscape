import { describe, expect, it } from "vitest";
import { explodeBounds, layerBounds, pixelSize, viewBoxAttr } from "./bounds";
import { blankDoc, sampleDoc } from "./sample";

describe("layerBounds", () => {
  it("요소 상자를 감싸고 여백을 둔다", () => {
    // L1: ws-01(180,300) 왼쪽 끝 105 · rack-a 오른쪽 850 · rtr 위 124 · rack-a 아래 590 · ups-1 오른쪽 1120
    expect(layerBounds(sampleDoc(), "L1", 40)).toEqual({ x: 65, y: 84, w: 1120 + 40 - 65, h: 590 + 40 - 84 });
  });
  it("빈 레이어는 바닥 전체", () => {
    const d = blankDoc();
    expect(layerBounds(d, d.layers[0].id, 10)).toEqual({ x: -10, y: -10, w: 1200, h: 680 });
  });
});

describe("explodeBounds", () => {
  it("레이어가 늘면 위로 gap 만큼 커진다", () => {
    const iso = { scale: 0.5, gap: 150 };
    const a = explodeBounds(4, iso), b = explodeBounds(5, iso);
    expect(b.y).toBe(a.y - 150);
    expect(b.h).toBe(a.h + 150);
    expect(explodeBounds(0, iso)).toEqual(explodeBounds(1, iso));
    expect(viewBoxAttr({ x: 1, y: 2, w: 3, h: 4 })).toBe("1 2 3 4");
  });
});

describe("pixelSize", () => {
  it("배율을 곱하되 긴 변 제한", () => {
    expect(pixelSize({ x: 0, y: 0, w: 1000, h: 500 }, 2)).toEqual({ w: 2000, h: 1000 });
    expect(pixelSize({ x: 0, y: 0, w: 10000, h: 5000 }, 2, 8192)).toEqual({ w: 8192, h: 4096 });
  });
});
