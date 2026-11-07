import { describe, expect, it } from "vitest";
import { closeTabInfo, crumbs, insertTab, moveTab, nextTab, type TabInfo } from "./tabs";

const T = (id: string, parent: string | null = null): TabInfo => ({ id, parent });

describe("탭 목록", () => {
  it("경로 — 맨 위 탭부터", () => {
    const tabs = [T("hq"), T("dc", "hq"), T("rack", "dc")];
    expect(crumbs(tabs, "rack")).toEqual(["hq", "dc", "rack"]);
    expect(crumbs(tabs, "hq")).toEqual(["hq"]);
    // 부모가 없거나 순환이면 멈춘다
    expect(crumbs([T("a", "x")], "a")).toEqual(["a"]);
    expect(crumbs([T("a", "b"), T("b", "a")], "a")).toEqual(["b", "a"]);
  });

  it("새 탭은 부모와 그 자손 뒤에", () => {
    let tabs = [T("hq"), T("other")];
    tabs = insertTab(tabs, T("dc", "hq"));
    expect(tabs.map((t) => t.id)).toEqual(["hq", "dc", "other"]);
    tabs = insertTab(tabs, T("rack", "dc"));
    tabs = insertTab(tabs, T("dc2", "hq"));
    expect(tabs.map((t) => t.id)).toEqual(["hq", "dc", "rack", "dc2", "other"]);
    expect(insertTab([T("a")], T("b")).map((t) => t.id)).toEqual(["a", "b"]);
  });

  it("닫기 — 지금 탭이면 부모로, 자식은 할아버지 밑으로", () => {
    const tabs = [T("hq"), T("dc", "hq"), T("rack", "dc"), T("x")];
    const r = closeTabInfo(tabs, "dc", "dc");
    expect(r.active).toBe("hq");
    expect(r.tabs).toEqual([T("hq"), T("rack", "hq"), T("x")]);
    // 지금 탭이 아니면 그대로
    expect(closeTabInfo(tabs, "x", "rack").active).toBe("rack");
    // 부모가 없으면 오른쪽, 끝이면 왼쪽
    expect(closeTabInfo([T("a"), T("b"), T("c")], "b", "b").active).toBe("c");
    expect(closeTabInfo([T("a"), T("b")], "b", "b").active).toBe("a");
    // 마지막 탭은 닫지 않는다
    expect(closeTabInfo([T("a")], "a", "a").tabs).toHaveLength(1);
  });

  it("다음·이전 탭(돌아서)", () => {
    const tabs = [T("a"), T("b"), T("c")];
    expect(nextTab(tabs, "c")).toBe("a");
    expect(nextTab(tabs, "a", -1)).toBe("c");
  });

  it("끌어 옮기기", () => {
    const tabs = [T("a"), T("b"), T("c")];
    expect(moveTab(tabs, "a", 2).map((t) => t.id)).toEqual(["b", "c", "a"]);
    expect(moveTab(tabs, "c", 0).map((t) => t.id)).toEqual(["c", "a", "b"]);
    expect(moveTab(tabs, "b", 1)).toBe(tabs);
    expect(moveTab(tabs, "x", 0)).toBe(tabs);
    expect(moveTab(tabs, "a", 99).map((t) => t.id)).toEqual(["b", "c", "a"]);
  });
});
