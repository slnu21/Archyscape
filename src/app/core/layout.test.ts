import { describe, expect, it } from "vitest";
import { isNavPos, nearestCorner, panelMode } from "./layout";

describe("layout", () => {
  it("가장 가까운 모서리", () => {
    expect(nearestCorner(900, 700, 1000, 800)).toBe("br");
    expect(nearestCorner(100, 700, 1000, 800)).toBe("bl");
    expect(nearestCorner(900, 50, 1000, 800)).toBe("tr");
    expect(nearestCorner(10, 10, 1000, 800)).toBe("tl");
    // 무대 밖으로 끌어도 모서리 하나
    expect(nearestCorner(-50, 2000, 1000, 800)).toBe("bl");
  });

  it("자리 값 검사", () => {
    expect(isNavPos("tl")).toBe(true);
    expect(isNavPos("center")).toBe(false);
    expect(isNavPos(undefined)).toBe(false);
  });

  it("패널은 고정이면 붙고, 아니면 볼 것이 있을 때만 뜬다", () => {
    const none = { pinned: false, sel: false, impact: false, layer: false };
    expect(panelMode(none)).toBe(null);
    expect(panelMode({ ...none, pinned: true })).toBe("dock");
    expect(panelMode({ ...none, sel: true })).toBe("float");
    expect(panelMode({ ...none, impact: true })).toBe("float");
    expect(panelMode({ ...none, layer: true })).toBe("float");
    expect(panelMode({ ...none, pinned: true, sel: true })).toBe("dock");
  });
});
