import { describe, expect, it } from "vitest";
import { parsePrefs, serializePrefs } from "./prefs";

describe("설정 — 레이어 지도·단계 목록 접기", () => {
  it("접기 상태를 읽고 쓴다", () => {
    expect(parsePrefs(serializePrefs({ navFolded: true, tlFolded: false }))).toEqual({ navFolded: true, tlFolded: false });
  });
  it("첫 실행 안내를 봤는지", () => {
    expect(parsePrefs(serializePrefs({ introDone: true }))).toEqual({ introDone: true });
    expect(parsePrefs('{"introDone":1}')).toEqual({});
  });
  it("모양이 틀리면 버린다(fail-soft)", () => {
    expect(parsePrefs('{"navFolded":"yes","tlFolded":1,"lang":"ko"}')).toEqual({ lang: "ko" });
    expect(parsePrefs("{깨짐")).toEqual({});
  });
});
