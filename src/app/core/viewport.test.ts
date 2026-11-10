import { describe, expect, it } from "vitest";
import { fit, MAX_ZOOM, offscreen, toWorld, zoomAt } from "./viewport";

describe("viewport", () => {
  it("toWorld 는 translate·scale 의 역", () => {
    expect(toWorld({ x: 100, y: 50, k: 2 }, 300, 250)).toEqual({ x: 100, y: 100 });
  });
  it("zoomAt 은 커서 아래 월드 점을 고정한다", () => {
    const v = { x: 40, y: 30, k: 1 };
    const before = toWorld(v, 200, 150);
    const z = zoomAt(v, 200, 150, 2);
    expect(z.k).toBe(2);
    const after = toWorld(z, 200, 150);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });
  it("배율은 한도 안으로", () => {
    expect(zoomAt({ x: 0, y: 0, k: 1 }, 0, 0, 99).k).toBe(MAX_ZOOM);
  });
  it("fit 은 사각형을 여백 안 가운데에", () => {
    const v = fit({ x: 0, y: 0, w: 1000, h: 500 }, { w: 1040, h: 600 }, { left: 20, top: 50, right: 20, bottom: 50 });
    expect(v.k).toBe(1);
    expect(v.x).toBe(20);
    expect(v.y).toBe(50);
    const s = fit({ x: 100, y: 100, w: 2000, h: 500 }, { w: 1040, h: 600 }, { left: 20, top: 50, right: 20, bottom: 50 });
    expect(s.k).toBe(0.5);
    expect(s.x + 100 * s.k).toBe(20);
  });
});

describe("offscreen", () => {
  const stage = { w: 800, h: 600 };
  const v = { x: -100, y: 0, k: 2 };
  it("조금이라도 보이면 false", () => {
    expect(offscreen(v, { x0: 40, y0: 10, x1: 60, y1: 30 }, stage)).toBe(false);
    expect(offscreen(v, { x0: 0, y0: 0, x1: 51, y1: 10 }, stage)).toBe(false);
  });
  it("완전히 밖이면 true(네 방향)", () => {
    expect(offscreen(v, { x0: 0, y0: 0, x1: 40, y1: 10 }, stage)).toBe(true);
    expect(offscreen(v, { x0: 460, y0: 0, x1: 500, y1: 10 }, stage)).toBe(true);
    expect(offscreen(v, { x0: 100, y0: -50, x1: 120, y1: -1 }, stage)).toBe(true);
    expect(offscreen(v, { x0: 100, y0: 301, x1: 120, y1: 320 }, stage)).toBe(true);
  });
});
