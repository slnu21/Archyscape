import { describe, expect, it } from "vitest";
import { collectLinked } from "./bundle";
import { crossImpact, findInBundle } from "./crossImpact";
import { toMarkdownBundle } from "./exporter";
import { impactOf } from "./impact";
import { sampleDoc } from "./sample";
import type { ArchyDoc, ArchyNode } from "./types";

const mini = (title: string, nodes: Partial<ArchyNode>[]): ArchyDoc => ({
  schema: "archyscape/0.1",
  title,
  layers: [{ id: "L1", name: "장비", kind: "infra" }],
  nodes: nodes.map((n, i) => ({ id: `n${i}`, layer: "L1", type: "server", name: `${title} ${i}`, x: 0, y: 0, ...n })),
  edges: [],
  links: [],
  scenarios: [],
});

// 본사(rack-a ↗ rack.archyscape) → 랙(sv ↗ deep.archyscape, back ↗ hq) → 깊은 곳
const hq = sampleDoc();
hq.nodes = hq.nodes.map((n) => (n.id === "rack-a" ? { ...n, ref: "rack.archyscape" } : n.id === "user" ? { ...n, ref: "office.archyscape" } : n));
const disk: Record<string, ArchyDoc> = {
  "C:\\a\\rack.archyscape": mini("랙 상세", [{ id: "sv", name: "DB 서버 9", ref: "deep.archyscape" }, { id: "back", ref: "hq.archyscape" }, { id: "x" }]),
  "C:\\a\\deep.archyscape": mini("깊은 곳", [{ id: "d1", name: "디스크 셸프" }]),
  "C:\\a\\office.archyscape": mini("사무동", [{ id: "o1" }]),
};
const read = async (p: string) => {
  if (!disk[p]) throw new Error("없음");
  return disk[p];
};
const bundle = () => collectLinked(hq, "C:\\a\\hq.archyscape", read);

describe("상세 파일까지 영향 분석", () => {
  it("영향 받은 요소에 걸린 상세 파일은 전체, 그 안의 상세 파일도(아래로 끝까지), 시작 파일은 빼고", async () => {
    const b = await bundle();
    const hits = crossImpact(b, b.files[0].key, impactOf(hq, "ups-1"));
    expect(hits.map((h) => `${h.key}:${h.count}`)).toEqual(["rack.archyscape:3", "deep.archyscape:1"]);
    expect(hits[0].via).toEqual({ file: "hq.archyscape", node: "rack-a" });
    expect(hits[1].via).toEqual({ file: "rack.archyscape", node: "sv" });
  });
  it("상세 파일이 걸린 요소가 영향 밖이면 없다", async () => {
    const b = await bundle();
    // 방화벽이 멈춰도 랙·사무동은 영향 밖
    expect(crossImpact(b, b.files[0].key, impactOf(hq, "fw")).map((h) => h.key)).toEqual([]);
  });
  it("AI 컨텍스트 — 영향 분석 절에 상세 파일까지", async () => {
    const md = toMarkdownBundle(await bundle(), { impactOf: "ups-1" });
    expect(md).toContain("- 상세 파일까지: `rack.archyscape` 랙 상세(요소 3개 전체) · `deep.archyscape` 깊은 곳(요소 1개 전체)");
  });
});

describe("상세 파일에서 찾기", () => {
  it("지금 파일은 빼고 파일 이름과 함께", async () => {
    const hits = findInBundle(await bundle(), "디스크");
    expect(hits.map((h) => `${h.file}:${h.id}`)).toEqual(["deep.archyscape:d1"]);
    expect(hits[0].path).toBe("C:\\a\\deep.archyscape");
    expect(findInBundle(await bundle(), "UPS")).toEqual([]);
  });
});
