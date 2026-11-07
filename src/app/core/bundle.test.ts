import { describe, expect, it } from "vitest";
import { collectLinked, mapBundle } from "./bundle";
import { toMarkdownBundle } from "./exporter";
import type { ArchyDoc, ArchyNode } from "./types";

const doc = (title: string, nodes: Partial<ArchyNode>[]): ArchyDoc => ({
  schema: "archyscape/0.1",
  title,
  layers: [{ id: "L1", name: "장비", kind: "infra" }],
  nodes: nodes.map((n, i) => ({ id: `n${i}`, layer: "L1", type: "server", name: `${title} 요소 ${i}`, x: 0, y: 0, ...n })),
  edges: [],
  links: [],
  scenarios: [],
});

// 가짜 디스크
const disk: Record<string, ArchyDoc> = {
  "C:\\a\\dc.archyscape": doc("전산실", [{ id: "rack", ref: "racks/r1.archyscape" }, { id: "back", ref: "hq.archyscape" }]),
  "C:\\a\\racks\\r1.archyscape": doc("랙 1", [{ id: "sv", ref: "../dc.archyscape" }]),
};
const read = async (p: string) => {
  const d = disk[p];
  if (!d) throw new Error("없음");
  return d;
};
const hq = doc("본사", [{ id: "dc", ref: "dc.archyscape" }, { id: "gone", ref: "없는.archyscape" }, { id: "plain" }]);

describe("연결 파일 묶기", () => {
  it("이어진 파일을 가까운 것부터, 순환은 한 번만", async () => {
    const b = await collectLinked(hq, "C:\\a\\hq.archyscape", read);
    expect(b.files.map((f) => f.key)).toEqual(["hq.archyscape", "dc.archyscape", "racks/r1.archyscape"]);
    expect(b.files[1].via).toEqual({ file: "hq.archyscape", node: "dc" });
    expect(b.links["hq.archyscape"]).toEqual({ dc: "dc.archyscape" });
    // 되돌아가는 연결도 뷰어 ↗ 로 갈 수 있게 남긴다
    expect(b.links["dc.archyscape"]).toEqual({ rack: "racks/r1.archyscape", back: "hq.archyscape" });
    expect(b.links["racks/r1.archyscape"]).toEqual({ sv: "dc.archyscape" });
    expect(b.missing).toEqual([{ file: "hq.archyscape", node: "gone", ref: "없는.archyscape", error: "없음" }]);
    expect(b.truncated).toBe(false);
  });

  it("너무 많으면 멈추고 알린다", async () => {
    const b = await collectLinked(hq, "C:\\a\\hq.archyscape", read, 2);
    expect(b.files).toHaveLength(2);
    expect(b.truncated).toBe(true);
  });

  it("모든 문서에 같은 변환", async () => {
    const b = mapBundle(await collectLinked(hq, "C:\\a\\hq.archyscape", read), (d) => ({ ...d, title: d.title + "!" }));
    expect(b.files.map((f) => f.doc.title)).toEqual(["본사!", "전산실!", "랙 1!"]);
  });

  it("Markdown 하나로 — 파일마다 절, 어디서 왔는지, 열 수 없던 연결", async () => {
    const md = toMarkdownBundle(await collectLinked(hq, "C:\\a\\hq.archyscape", read));
    expect(md.startsWith("# 본사 — Archyscape 아키텍처 컨텍스트")).toBe(true);
    expect(md).toContain("# 연결 파일 `dc.archyscape` — 전산실");
    expect(md).toContain("> `hq.archyscape` 의 **본사 요소 0**(`dc`)에서 연결");
    // 연결 파일 안의 제목은 한 단계 내린다
    expect(md).toContain("## 전산실 — Archyscape 아키텍처 컨텍스트");
    expect(md).toContain("### L0 · 장비");
    expect(md).toContain("# 연결 파일 `racks/r1.archyscape` — 랙 1");
    expect(md).toContain("- `hq.archyscape` 의 `gone` → `없는.archyscape` — 없음");
  });
});
