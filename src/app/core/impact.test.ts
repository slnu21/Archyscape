import { describe, expect, it } from "vitest";
import { impactOf } from "./impact";
import { sampleDoc } from "./sample";

const doc = sampleDoc();

describe("impactOf", () => {
  it("UPS-1 → 전원 → 랙 → 호스트·스토리지 → VM → 서비스", () => {
    const set = impactOf(doc, "ups-1");
    expect([...set].sort()).toEqual(
      ["ups-1", "rack-a", "host-01", "host-02", "stor-01", "vm-web", "vm-app", "vm-db", "svc-web", "svc-api", "svc-db"].sort(),
    );
  });
  it("자기 자신만 있는 말단", () => {
    expect([...impactOf(doc, "svc-web")]).toEqual(["svc-web"]);
  });
  it("전산실은 설치된 장비와 그 위까지", () => {
    const set = impactOf(doc, "z-dc");
    for (const id of ["rtr", "fw", "sw-core", "rack-a", "host-01", "vsw", "svc-db"]) expect(set.has(id)).toBe(true);
    expect(set.has("ws-01")).toBe(false);
    expect(set.has("ups-1")).toBe(false);
  });
  it("순환이 있어도 끝난다", () => {
    const cyc = { ...doc, links: [...doc.links, { id: "x", from: "host-01", to: "svc-web", kind: "uses" as const }] };
    expect(impactOf(cyc, "host-01").has("host-01")).toBe(true);
  });
});
