import { describe, expect, it } from "vitest";
import { explodeBounds } from "./bounds";
import { FLOOR_H, FLOOR_W } from "./catalog";
import { explodeGeo, explodePlane, GAP_RATIO, PLANE_PAD, planeDepth } from "./explode";
import { box } from "./geometry";
import { blankDoc, sampleDoc } from "./sample";

const base = { scale: 0.5, gap: 150 };

describe("explodePlane", () => {
  it("빈 문서는 바닥 전체", () => {
    expect(explodePlane(blankDoc())).toEqual({ x0: 0, y0: 0, x1: FLOOR_W, y1: FLOOR_H });
  });
  it("모든 레이어 요소를 감싸고 여백을 둔다", () => {
    const d = sampleDoc();
    const p = explodePlane(d);
    for (const n of d.nodes) {
      const b = box(n);
      expect(b.x0 - p.x0).toBeGreaterThanOrEqual(PLANE_PAD);
      expect(p.y1 - b.y1).toBeGreaterThanOrEqual(PLANE_PAD);
    }
    expect(d.nodes.some((n) => box(n).x0 - PLANE_PAD === p.x0)).toBe(true);
  });
});

describe("explodeGeo", () => {
  it("간격 = 판 깊이 × 비율(최소는 기본 간격) — 위 판이 아래 판을 거의 덮지 않는다", () => {
    const d = sampleDoc();
    const g = explodeGeo(d, base);
    const depth = planeDepth(g.plane, base.scale);
    expect(g.iso.gap).toBe(Math.max(150, Math.round(depth * GAP_RATIO)));
    expect(g.iso.gap / depth).toBeGreaterThan(0.55);
  });
  it("작은 문서는 기본 간격을 지킨다", () => {
    const d = blankDoc();
    d.nodes.push({ id: "a", layer: d.layers[0].id, type: "server", name: "a", x: 100, y: 100 });
    expect(explodeGeo(d, base).iso.gap).toBe(150);
  });
  it("같은 문서 객체면 같은 결과(캐시), 바뀐 문서는 다시 계산", () => {
    const d = sampleDoc();
    expect(explodeGeo(d, base)).toBe(explodeGeo(d, base));
    const moved = { ...d, nodes: d.nodes.map((n, i) => (i === 0 ? { ...n, x: n.x - 400 } : n)) };
    expect(explodeGeo(moved, base).plane.x0).toBeLessThan(explodeGeo(d, base).plane.x0);
  });
});

describe("explodeBounds", () => {
  it("레이어가 늘면 위로 gap 만큼 커진다", () => {
    const g = explodeGeo(sampleDoc(), base);
    const a = explodeBounds(4, g), b = explodeBounds(5, g);
    expect(b.y).toBe(a.y - g.iso.gap);
    expect(b.h).toBe(a.h + g.iso.gap);
    expect(explodeBounds(0, g)).toEqual(explodeBounds(1, g));
  });
  it("판 네 모서리가 모두 안에 든다", () => {
    const g = explodeGeo(sampleDoc(), base);
    const r = explodeBounds(4, g);
    const k = 0.866 * base.scale;
    const { x0, y0, x1, y1 } = g.plane;
    for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) {
      const px = (x - y) * k, py = (x + y) * 0.5 * base.scale;
      expect(px).toBeGreaterThanOrEqual(r.x);
      expect(px).toBeLessThanOrEqual(r.x + r.w);
      expect(py).toBeLessThanOrEqual(r.y + r.h);
      expect(py - 3 * g.iso.gap).toBeGreaterThanOrEqual(r.y);
    }
  });
});
