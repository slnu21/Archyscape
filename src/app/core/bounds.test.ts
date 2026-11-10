import { describe, expect, it } from "vitest";
import { followRect, layerBounds, panRect, pixelSize, viewBoxAttr, zoomRect } from "./bounds";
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

describe("viewBoxAttr", () => {
  it("x y w h", () => expect(viewBoxAttr({ x: 1, y: 2, w: 3, h: 4 })).toBe("1 2 3 4"));
});

describe("pixelSize", () => {
  it("배율을 곱하되 긴 변 제한", () => {
    expect(pixelSize({ x: 0, y: 0, w: 1000, h: 500 }, 2)).toEqual({ w: 2000, h: 1000 });
    expect(pixelSize({ x: 0, y: 0, w: 10000, h: 5000 }, 2, 8192)).toEqual({ w: 8192, h: 4096 });
  });
});

describe("zoomRect · panRect", () => {
  const base = { x: 0, y: 0, w: 1000, h: 500 };
  it("고정점은 그대로, 너비는 1/factor", () => {
    const r = zoomRect(base, 250, 100, 2, base);
    expect(r).toEqual({ x: 125, y: 50, w: 500, h: 250 });
    // 고정점의 비율 위치가 같다
    expect((250 - r.x) / r.w).toBeCloseTo(250 / 1000);
  });
  it("너무 가깝거나 멀면 멈춘다", () => {
    expect(zoomRect(base, 0, 0, 100, base).w).toBe(125);
    expect(zoomRect(base, 0, 0, 0.01, base).w).toBe(1500);
  });
  it("끌기", () => expect(panRect(base, 10, -5)).toEqual({ x: -10, y: 5, w: 1000, h: 500 }));
  it("따라가기 — k=1 이면 점이 가운데, 크기는 그대로", () => {
    expect(followRect(base, [900, 400])).toEqual({ x: 400, y: 150, w: 1000, h: 500 });
  });
  it("따라가기 — k 만큼만 다가간다(부드럽게)", () => {
    const r = followRect(base, [700, 250], 0.5);
    expect(r).toEqual({ x: 100, y: 0, w: 1000, h: 500 });
    expect(followRect(base, [500, 250], 0.3)).toEqual(base);
  });
});
