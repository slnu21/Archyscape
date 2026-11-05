import { describe, expect, it } from "vitest";
import { sampleDoc } from "../core/sample";
import { serializeDoc } from "../core/serialize";
import { runCli, USAGE, warnings } from "./commands";

const files: Record<string, string> = {
  "ok.archyscape": serializeDoc(sampleDoc()),
  "bad.archyscape": serializeDoc({ ...sampleDoc(), edges: [...sampleDoc().edges, { id: "e-x", from: "rtr", to: "vm-web", kind: "network" }] }),
  "junk.txt": "not json",
};
const read = (p: string) => {
  if (!(p in files)) throw new Error("ENOENT");
  return files[p];
};
const run = (...argv: string[]) => runCli(argv, read);

describe("validate", () => {
  it("유효하면 0 과 주의 목록", () => {
    const r = run("validate", "ok.archyscape");
    expect(r.code).toBe(0);
    expect(r.out).toContain("OK — ok.archyscape");
    expect(r.out).toContain("자리 어긋남: vm-db");
  });
  it("규칙을 어기면 1 과 이유", () => {
    const r = run("validate", "bad.archyscape");
    expect(r.code).toBe(1);
    expect(r.out).toContain("양 끝이 다른 레이어");
  });
  it("--json", () => {
    const j = JSON.parse(run("validate", "bad.archyscape", "--json").out);
    expect(j.ok).toBe(false);
    expect(j.errors.length).toBeGreaterThan(0);
    expect(JSON.parse(run("validate", "ok.archyscape", "--json").out).warnings).toHaveLength(1);
  });
  it("파일이 없거나 JSON 이 아니면", () => {
    expect(run("validate", "none.archyscape").code).toBe(2);
    expect(run("validate", "junk.txt").code).toBe(1);
    expect(run("validate").code).toBe(2);
  });
});

describe("summary·impact·list·new-id", () => {
  it("summary 는 AI 컨텍스트 Markdown(영향 분석 포함 가능)", () => {
    expect(run("summary", "ok.archyscape").out).toContain("# 본사 IT 인프라 — Archyscape 아키텍처 컨텍스트");
    expect(run("summary", "ok.archyscape", "--impact", "ups-1").out).toContain("## 영향 분석: UPS-1");
    expect(run("summary", "ok.archyscape", "--impact", "nope").code).toBe(1);
  });
  it("impact — 레이어별, --json", () => {
    const r = run("impact", "ok.archyscape", "host-01");
    expect(r.code).toBe(0);
    expect(r.out).toMatch(/^host-01\(ESXi host-01\) 가 멈추면 \d+개가 함께 멈춥니다/);
    expect(r.out).toContain("vm-web(VM web-01)");
    const j = JSON.parse(run("impact", "ok.archyscape", "host-01", "--json").out);
    expect(j.layers[0].nodes.length).toBeGreaterThan(0);
    expect(run("impact", "ok.archyscape", "nope").code).toBe(1);
  });
  it("list — 레이어·종류로 거르기", () => {
    const rows = JSON.parse(run("list", "ok.archyscape", "--layer", "L1", "--type", "server", "--json").out);
    expect(rows.map((r: { id: string }) => r.id)).toEqual(["host-01", "host-02"]);
    expect(rows[0]).toMatchObject({ layer: "L1", layerIndex: 1, parent: "rack-a", x: 530, y: 435 });
    expect(run("list", "ok.archyscape").out.split("\n")[0]).toBe("id\t종류\t레이어\t이름\t포함\tx,y");
  });
  it("new-id — 문서에 없는 id 를 차례로", () => {
    expect(run("new-id", "ok.archyscape", "vm", "2").out).toBe("vm-1\nvm-2");
    expect(run("new-id", "ok.archyscape", "host").out).toBe("host-1");
    expect(JSON.parse(run("new-id", "ok.archyscape", "l", "1", "--json").out)).toEqual(["l-17"]); // 예제의 관계가 l-1…l-16
    expect(run("new-id", "ok.archyscape", "1bad").code).toBe(2);
  });
  it("도움말·모르는 명령", () => {
    expect(run().out).toBe(USAGE);
    expect(run("zzz").code).toBe(2);
  });
});

describe("warnings", () => {
  it("없는 사용자 개체·랙 밖 U·그릴 수 없는 단계", () => {
    const d = sampleDoc();
    const w = warnings({
      ...d,
      nodes: d.nodes.map((n) => (n.id === "rtr" ? { ...n, custom: "t-9", u: { pos: 1, size: 1 } } : n)),
      scenarios: [{ id: "s-x", name: "x", steps: [{ from: "rtr", to: "rtr", label: "" }] }],
    });
    expect(w.some((x) => x.includes("없는 사용자 개체 t-9"))).toBe(true);
    expect(w.some((x) => x.includes("랙 안이 아닌데 U"))).toBe(true);
    expect(w.some((x) => x.includes("시나리오 s-x 1단계"))).toBe(true);
  });
});
