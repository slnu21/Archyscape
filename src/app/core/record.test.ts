import { describe, expect, it } from "vitest";
import { addScenario } from "./commands";
import { recordPick, resumeFrom } from "./record";
import { sampleDoc } from "./sample";

const fresh = () => {
  const r = addScenario(sampleDoc());
  return { doc: r.doc, sc: r.id };
};
const steps = (d: ReturnType<typeof sampleDoc>, sc: string) => d.scenarios.find((s) => s.id === sc)!.steps.map((t) => `${t.from}>${t.to}`).join(",");

describe("recordPick", () => {
  it("처음 고른 요소는 출발점만, 다음부터 단계(레이어를 넘나들어도)", () => {
    const { doc, sc } = fresh();
    const a = recordPick(doc, sc, null, { type: "node", id: "user" });
    expect(a).toMatchObject({ last: "user", added: false });
    const b = recordPick(a.doc, sc, a.last, { type: "node", id: "ws-01" });
    expect(b).toMatchObject({ last: "ws-01", added: true });
    expect(steps(b.doc, sc)).toBe("user>ws-01");
  });
  it("같은 요소를 다시 고르면 그대로", () => {
    const { doc, sc } = fresh();
    expect(recordPick(doc, sc, "user", { type: "node", id: "user" })).toMatchObject({ doc, added: false });
  });
  it("연결을 고르면 그 연결이 단계, 출발점이 도착 쪽이면 거꾸로", () => {
    const { doc, sc } = fresh();
    const e = doc.edges[0];
    const fwd = recordPick(doc, sc, null, { type: "edge", id: e.id });
    expect(steps(fwd.doc, sc)).toBe(`${e.from}>${e.to}`);
    expect(fwd.last).toBe(e.to);
    const back = recordPick(doc, sc, e.to, { type: "edge", id: e.id });
    expect(steps(back.doc, sc)).toBe(`${e.to}>${e.from}`);
    expect(back.last).toBe(e.from);
  });
  it("레이어 간 관계를 고르면 그 관계가 단계", () => {
    const { doc, sc } = fresh();
    const l = doc.links[0];
    const r = recordPick(doc, sc, null, { type: "link", id: l.id });
    expect(steps(r.doc, sc)).toBe(`${l.from}>${l.to}`);
  });
  it("없는 것·없는 시나리오는 그대로", () => {
    const { doc, sc } = fresh();
    expect(recordPick(doc, sc, null, { type: "node", id: "nope" }).doc).toBe(doc);
    expect(recordPick(doc, sc, null, { type: "edge", id: "nope" }).doc).toBe(doc);
    expect(recordPick(doc, "nope", "user", { type: "node", id: "ws-01" }).added).toBe(false);
  });
  it("지워진 출발점이면 새 출발점으로", () => {
    const { doc, sc } = fresh();
    expect(recordPick(doc, sc, "gone", { type: "node", id: "user" })).toMatchObject({ last: "user", added: false });
  });
});

describe("resumeFrom", () => {
  it("마지막 단계의 도착지에서 이어 간다", () => {
    const d = sampleDoc();
    const sc = d.scenarios[0];
    expect(resumeFrom(d, sc.id)).toBe(sc.steps.at(-1)!.to);
    const f = fresh();
    expect(resumeFrom(f.doc, f.sc)).toBeNull();
  });
});
