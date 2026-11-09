import { describe, expect, it } from "vitest";
import { addLink, addNode, placeNodes } from "./commands";
import { defaultLinkTarget, linkTargets } from "./linkTargets";
import { nodeById } from "./query";
import { sampleDoc } from "./sample";
import type { ArchyDoc } from "./types";

/** L3 에 서비스 하나를 (x,y) 에 놓는다 */
function serviceAt(x: number, y: number): { doc: ArchyDoc; id: string } {
  const r = addNode(sampleDoc(), "service", "L3", { x, y });
  return { doc: placeNodes(r.doc, { [r.id]: { x, y } }), id: r.id };
}

describe("linkTargets", () => {
  it("아래 레이어 전부 — 가까운 레이어부터", () => {
    expect(linkTargets(sampleDoc(), "svc-web").map((g) => g.layer.id)).toEqual(["L2", "L1", "L0"]);
  });
  it("맨 아래 레이어는 대상이 없다", () => {
    const l0 = sampleDoc().nodes.find((n) => n.layer === "L0")!;
    expect(linkTargets(sampleDoc(), l0.id)).toEqual([]);
  });
});

describe("defaultLinkTarget", () => {
  it("같은 자리에 쌓인 가장 작은 요소(바로 아래 레이어 먼저)", () => {
    const host = nodeById(sampleDoc(), "host-01")!;
    const { doc, id } = serviceAt(host.x, host.y);
    expect(defaultLinkTarget(doc, id)).toBe("vm-web");
  });
  it("이미 관계가 있는 것은 건너뛴다", () => {
    const host = nodeById(sampleDoc(), "host-01")!;
    const s = serviceAt(host.x, host.y);
    const doc = addLink(s.doc, s.id, "vm-web", "runs-on").doc;
    expect(defaultLinkTarget(doc, s.id)).not.toBe("vm-web");
  });
  it("바로 아래 레이어에 아무것도 없으면 더 아래(레이어 건너뛰기) — 예: 물리 서버 위 Docker", () => {
    const ups = nodeById(sampleDoc(), "ups-1")!;
    const { doc, id } = serviceAt(ups.x, ups.y);
    expect(defaultLinkTarget(doc, id)).toBe("ups-1");
  });
});
