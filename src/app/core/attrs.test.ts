import { describe, expect, it } from "vitest";
import { runCli } from "../cli/commands";
import { addAttr, attrsOf, attrText, moveAttr, removeAttr, shownAttrs, tipAttrs, updateAttr, validAttrs } from "./attrs";
import { attrsHeight, layerBounds } from "./bounds";
import { toMarkdown } from "./exporter";
import { parsePrefs, serializePrefs } from "./prefs";
import { nodeById } from "./query";
import { sampleDoc } from "./sample";
import { parseDoc, serializeDoc } from "./serialize";

const withAttrs = () => {
  let d = sampleDoc();
  d = addAttr(d, "host-01", { key: "IP", value: "10.0.0.11", pin: true });
  d = addAttr(d, "host-01", { key: "OS", value: "ESXi 8" });
  d = addAttr(d, "host-01");
  return d;
};

describe("속성 명령", () => {
  it("추가·고치기·지우기 — 비면 attrs 필드가 없어진다", () => {
    let d = withAttrs();
    expect(attrsOf(nodeById(d, "host-01")!)).toHaveLength(3);
    d = updateAttr(d, "host-01", 2, { key: "담당", value: "인프라팀" });
    expect(nodeById(d, "host-01")!.attrs![2]).toEqual({ key: "담당", value: "인프라팀" });
    d = updateAttr(d, "host-01", 0, { pin: false });
    expect(nodeById(d, "host-01")!.attrs![0]).toEqual({ key: "IP", value: "10.0.0.11" }); // pin:false 는 저장하지 않는다
    for (let i = 0; i < 3; i++) d = removeAttr(d, "host-01", 0);
    expect("attrs" in nodeById(d, "host-01")!).toBe(false);
    expect(addAttr(d, "ghost")).toBe(d);
  });
  it("순서 바꾸기 — 끝이면 그대로", () => {
    const d = withAttrs();
    const m = moveAttr(d, "host-01", 1, -1);
    expect(nodeById(m, "host-01")!.attrs!.map((a) => a.key)).toEqual(["OS", "IP", ""]);
    expect(moveAttr(d, "host-01", 0, -1)).toBe(d);
    expect(moveAttr(d, "host-01", 2, 1)).toBe(d);
  });
  it("보이기 — 고정한 것만 / 전부, 빈 줄은 빼고", () => {
    const n = nodeById(withAttrs(), "host-01")!;
    expect(shownAttrs(n, "hover").map((a) => a.key)).toEqual(["IP"]);
    expect(shownAttrs(n, "always").map((a) => a.key)).toEqual(["IP", "OS"]);
    expect(tipAttrs(n)).toHaveLength(2);
    expect(attrText({ key: " IP ", value: "1.2.3.4" })).toBe("IP: 1.2.3.4");
    expect(attrText({ key: "", value: "메모" })).toBe("메모");
  });
});

describe("파일·내보내기", () => {
  it("저장했다 열면 그대로, 모양이 틀리면 열지 않는다", () => {
    const d = withAttrs();
    const r = parseDoc(serializeDoc(d));
    expect(r.ok && nodeById(r.doc, "host-01")!.attrs).toEqual(nodeById(d, "host-01")!.attrs);
    const bad = { ...d, nodes: d.nodes.map((n) => (n.id === "fw" ? { ...n, attrs: [{ key: "IP", value: 3 }] } : n)) };
    const rb = parseDoc(JSON.stringify(bad));
    expect(rb.ok).toBe(false);
    if (!rb.ok) expect(rb.errors.join()).toContain("fw: 속성(attrs)");
    expect(validAttrs([])).toBe(true);
    expect(validAttrs({})).toBe(false);
    expect(validAttrs([{ key: "a", value: "b", pin: "y" }])).toBe(false);
  });
  it("Markdown 에 속성 줄, CLI list --json 에 attrs", () => {
    const d = withAttrs();
    expect(toMarkdown(d)).toContain("  - 속성: IP: 10.0.0.11 · OS: ESXi 8");
    const rows = JSON.parse(runCli(["list", "a", "--json"], () => serializeDoc(d)).out);
    expect(rows.find((r: { id: string }) => r.id === "host-01").attrs).toEqual([
      { key: "IP", value: "10.0.0.11", pin: true },
      { key: "OS", value: "ESXi 8" },
    ]);
  });
  it("이미지 범위는 카드 아래 속성 줄까지", () => {
    let d = sampleDoc();
    // 랙 바닥(590) 근처 카드 stor-01(아래 561)에 속성 넷 → 561 + 52 = 613
    for (const k of ["a", "b", "c", "d"]) d = addAttr(d, "stor-01", { key: k, value: "1", pin: true });
    expect(attrsHeight(nodeById(d, "stor-01")!, "hover")).toBe(4 * 12 + 4);
    expect(layerBounds(d, "L1").h - layerBounds(sampleDoc(), "L1").h).toBe(613 - 590);
    expect(attrsHeight(nodeById(d, "rack-a")!, "always")).toBe(0);
  });
  it("설정 — 속성 보이기 방식", () => {
    expect(parsePrefs(serializePrefs({ attrMode: "always" }))).toEqual({ attrMode: "always" });
    expect(parsePrefs('{"attrMode":"x"}')).toEqual({});
  });
});
