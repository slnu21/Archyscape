import { describe, expect, it } from "vitest";
import { box, containerAt, descendants, groupsBySize, pointAlong, project, route, snap } from "./geometry";
import { nodeById } from "./query";
import { sampleDoc } from "./sample";

const doc = sampleDoc();
const N = (id: string) => nodeById(doc, id)!;

describe("box", () => {
  it("일반 노드는 중심 기준 150×52", () => {
    expect(box(N("sw-core"))).toEqual({ x0: 565, y0: 264, x1: 715, y1: 316, cx: 640, cy: 290 });
  });
  it("그룹은 좌상단 + w,h", () => {
    expect(box(N("rack-a"))).toMatchObject({ x0: 430, y0: 370, x1: 850, y1: 590, cx: 640, cy: 480 });
  });
});

describe("route", () => {
  it("x 가 겹치면 겹침 구간 가운데의 수직 직선", () => {
    expect(route(N("fw"), N("sw-core"))).toEqual([[700, 176], [700, 264]]);
  });
  it("y 가 겹치면 수평 직선 — 그룹 테두리에서 끝난다", () => {
    expect(route(N("ups-1"), N("rack-a"))).toEqual([[970, 500], [850, 500]]);
  });
  it("겹침이 없고 가로 간격이 더 넓으면 Z 자(가로-세로-가로)", () => {
    expect(route(N("sw-acc"), N("sw-core"))).toEqual([[255, 470], [410, 470], [410, 290], [565, 290]]);
  });
  it("거꾸로 가면 경로도 거꾸로 붙는다", () => {
    expect(route(N("svc-db"), N("svc-api"))).toEqual([[695, 509], [695, 461]]);
  });
});

describe("pointAlong", () => {
  const pts: [number, number][] = [[0, 0], [10, 0], [10, 10]];
  it("양 끝과 중간", () => {
    expect(pointAlong(pts, 0)).toEqual([0, 0]);
    expect(pointAlong(pts, 0.5)).toEqual([10, 0]);
    expect(pointAlong(pts, 1)).toEqual([10, 10]);
    expect(pointAlong(pts, 0.75)).toEqual([10, 5]);
  });
  it("범위 밖 t 는 잘린다, 점 하나·빈 경로도 안전", () => {
    expect(pointAlong(pts, 2)).toEqual([10, 10]);
    expect(pointAlong([[3, 4]], 0.5)).toEqual([3, 4]);
    expect(pointAlong([], 0.5)).toEqual([0, 0]);
  });
});

describe("project", () => {
  it("레이어가 올라갈수록 gap 만큼 위로", () => {
    const iso = { scale: 0.5, gap: 100 };
    const [x0, y0] = project(100, 100, 0, iso);
    const [x2, y2] = project(100, 100, 2, iso);
    expect(x0).toBeCloseTo(0);
    expect(y0).toBeCloseTo(50);
    expect(x2).toBeCloseTo(0);
    expect(y2).toBeCloseTo(-150);
  });
});

describe("포함 관계", () => {
  it("containerAt 은 가장 작은 그룹", () => {
    expect(containerAt(doc, "L0", 100, 300)?.id).toBe("z-office");
    expect(containerAt(doc, "L0", 30, 30)?.id).toBe("bldg");
    expect(containerAt(doc, "L0", 5, 5)).toBeUndefined();
  });
  it("except 로 자기 자신을 뺀다", () => {
    expect(containerAt(doc, "L0", 100, 300, new Set(["z-office"]))?.id).toBe("bldg");
  });
  it("descendants 는 재귀", () => {
    expect(descendants(doc, "bldg").sort()).toEqual(["z-dc", "z-office", "z-ups"]);
    expect(descendants(doc, "rack-a").sort()).toEqual(["host-01", "host-02", "stor-01"]);
  });
  it("groupsBySize 는 큰 것부터", () => {
    expect(groupsBySize(doc.nodes.filter((n) => n.layer === "L0")).map((n) => n.id)[0]).toBe("bldg");
  });
  it("snap", () => {
    expect(snap(14)).toBe(10);
    expect(snap(15)).toBe(20);
    expect(snap(-14)).toBe(-10);
  });
});
