import { describe, expect, it } from "vitest";
import { charEm, clipPx } from "./text";

const width = (s: string, f: number) => [...s].reduce((a, c) => a + charEm(c) * f, 0);

describe("clipPx — 칸 폭에 맞춰 자르기", () => {
  it("들어가면 그대로", () => {
    expect(clipPx("코어 스위치", 96, 12.5)).toBe("코어 스위치");
    expect(clipPx("ESXi host-01", 96, 12.5)).toBe("ESXi host-01");
  });
  it("넘치면 말줄임 — 말줄임표까지 칸 안", () => {
    for (const s of ["주문 처리 데이터베이스 서버", "ESXi-production-host-0123", "Windows Server 2022 Datacenter", "가상 머신 on 서버 1"]) {
      const c = clipPx(s, 96, 12.5);
      expect(c.endsWith("…")).toBe(true);
      expect(width(c, 12.5)).toBeLessThanOrEqual(96);
    }
  });
  it("한글은 영문 소문자보다 넓게 친다", () => {
    expect(charEm("가")).toBeGreaterThan(charEm("a"));
    expect(charEm("W")).toBeGreaterThan(charEm("i"));
  });
  it("빈 문자열·아주 좁은 칸", () => {
    expect(clipPx("", 50, 12)).toBe("");
    expect(clipPx("가나다", 5, 12)).toBe("…");
  });
});
