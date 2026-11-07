import { describe, expect, it } from "vitest";
import { linksFrom, nodeById } from "./query";
import { sampleDoc } from "./sample";

describe("찾기 색인", () => {
  it("id 로 찾기 — 없는 id·빈 id", () => {
    const d = sampleDoc();
    expect(nodeById(d, "host-01")?.name).toBe("ESXi host-01");
    expect(nodeById(d, "없음")).toBeUndefined();
    expect(nodeById(d, null)).toBeUndefined();
  });
  it("배열에 나중에 넣어도(길이가 바뀌면) 다시 만든다", () => {
    const d = sampleDoc();
    expect(nodeById(d, "late")).toBeUndefined();
    d.nodes.push({ id: "late", layer: "L1", type: "server", name: "늦게", x: 0, y: 0 });
    expect(nodeById(d, "late")?.name).toBe("늦게");
  });
  it("같은 id 가 둘이면 앞의 것(find 와 같게)", () => {
    const d = sampleDoc();
    const dup = { ...d, nodes: [...d.nodes, { ...d.nodes[0], name: "뒤" }] };
    expect(nodeById(dup, d.nodes[0].id)?.name).toBe(d.nodes[0].name);
  });
  it("나가는 관계 — 문서 순서, 새 문서는 새 색인", () => {
    const d = sampleDoc();
    expect(linksFrom(d, "svc-web").map((l) => l.to)).toEqual(d.links.filter((l) => l.from === "svc-web").map((l) => l.to));
    expect(linksFrom(d, "없음")).toEqual([]);
    const n = { ...d, links: [...d.links, { id: "x", from: "svc-web", to: "vm-app", kind: "uses" as const }] };
    expect(linksFrom(n, "svc-web").at(-1)?.id).toBe("x");
    expect(linksFrom(d, "svc-web").some((l) => l.id === "x")).toBe(false);
  });
});
