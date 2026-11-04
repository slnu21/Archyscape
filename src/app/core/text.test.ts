import { describe, expect, it } from "vitest";
import { clipText } from "./text";

describe("clipText", () => {
  it("짧으면 그대로", () => {
    expect(clipText("코어 스위치", 13)).toBe("코어 스위치");
    expect(clipText("ESXi host-01", 13)).toBe("ESXi host-01");
  });
  it("넘치면 말줄임", () => {
    expect(clipText("아주아주아주아주아주아주아주 긴 이름", 13)).toBe("아주아주아주아주아주아주아…");
    expect(clipText("a".repeat(40), 13)).toBe("a".repeat(22) + "…");
  });
  it("빈 문자열", () => {
    expect(clipText("", 5)).toBe("");
  });
});
