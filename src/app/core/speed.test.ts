import { describe, expect, it } from "vitest";
import { isSpeed, nextSpeed, speedLabel } from "./speed";

describe("재생 배속", () => {
  it("1 → 1.5 → 2 → 0.5 → 1 로 돈다", () => {
    expect(nextSpeed(1)).toBe(1.5);
    expect(nextSpeed(1.5)).toBe(2);
    expect(nextSpeed(2)).toBe(0.5);
    expect(nextSpeed(0.5)).toBe(1);
  });
  it("모르는 값이면 1", () => {
    expect(nextSpeed(3)).toBe(1);
    expect(nextSpeed(NaN)).toBe(1);
  });
  it("검사와 글자", () => {
    expect(isSpeed(2)).toBe(true);
    expect(isSpeed("2")).toBe(false);
    expect(isSpeed(0)).toBe(false);
    expect(speedLabel(1.5)).toBe("1.5×");
  });
});
