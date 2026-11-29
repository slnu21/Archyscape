import { describe, expect, it } from "vitest";
import { EXAMPLE_IDS, exampleDoc, isExampleId } from "./examples";
import { rackProblems } from "./rack";
import { parseDoc, serializeDoc } from "./serialize";
import type { ArchyNode } from "./types";

const HANGUL = /[가-힣]/;

describe("예제 문서", () => {
  it("여덟 가지, 모르는 id 는 null", () => {
    expect(EXAMPLE_IDS).toEqual(["three-tier", "dr-pair", "rack-42u", "net-separation", "firewall-ha", "vmware-cluster", "backup", "server-room"]);
    expect(isExampleId("dr-pair")).toBe(true);
    expect(isExampleId("nope")).toBe(false);
    expect(isExampleId(null)).toBe(false);
    expect(exampleDoc("nope", "ko")).toBeNull();
  });

  for (const id of EXAMPLE_IDS) {
    describe(id, () => {
      const ko = exampleDoc(id, "ko")!;
      const en = exampleDoc(id, "en")!;

      it("저장·열기 검증을 통과(두 언어)", () => {
        for (const d of [ko, en]) {
          const r = parseDoc(serializeDoc(d));
          expect(r.ok, r.ok ? "" : r.errors.join("\n")).toBe(true);
        }
      });

      it("영어판에는 한글이 없고, 좌표·관계는 같다", () => {
        expect(JSON.stringify(en)).not.toMatch(HANGUL);
        expect(en.nodes.map((n) => [n.id, n.x, n.y])).toEqual(ko.nodes.map((n) => [n.id, n.x, n.y]));
        expect(en.links).toEqual(ko.links);
      });

      it("자식은 부모 상자 안, 같은 레이어 카드끼리 겹치지 않는다", () => {
        const byId = new Map(ko.nodes.map((n) => [n.id, n]));
        const inside = (c: ArchyNode, p: ArchyNode) => c.x > p.x && c.x < p.x + p.w! && c.y > p.y && c.y < p.y + p.h!;
        for (const n of ko.nodes) if (n.parent && n.w === undefined) expect(inside(n, byId.get(n.parent)!), n.id).toBe(true);
        const cards = ko.nodes.filter((n) => n.w === undefined);
        for (const a of cards)
          for (const b of cards)
            if (a.id < b.id && a.layer === b.layer) expect(Math.abs(a.x - b.x) >= 110 || Math.abs(a.y - b.y) >= 80, `${a.id}·${b.id}`).toBe(true);
      });

      it("시나리오 단계는 있는 요소만, 랙은 U 겹침 없음", () => {
        const ids = new Set(ko.nodes.map((n) => n.id));
        for (const s of ko.scenarios) for (const st of s.steps) expect(ids.has(st.from) && ids.has(st.to), `${st.from}→${st.to}`).toBe(true);
        for (const r of ko.nodes.filter((n) => n.type === "rack")) expect(rackProblems(ko, r.id)).toEqual([]);
      });

      it("내 개체(custom)는 문서에 정의된 종류만, 레이어 간 관계는 다른 레이어끼리", () => {
        const types = new Set((ko.types ?? []).map((t) => t.id));
        for (const n of ko.nodes) if (n.custom) expect(types.has(n.custom), n.id).toBe(true);
        const layerOf = new Map(ko.nodes.map((n) => [n.id, n.layer]));
        for (const l of ko.links) expect(layerOf.get(l.from), l.id).not.toBe(layerOf.get(l.to));
      });
    });
  }
});
