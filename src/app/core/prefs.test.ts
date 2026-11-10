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
  it("화면 틀 — 패널 고정·아이콘 막대·레이어 지도 자리와 크기", () => {
    const p = { panelPinned: true, paletteRail: true, navPos: "tl" as const, navSize: "s" as const };
    expect(parsePrefs(serializePrefs(p))).toEqual(p);
    expect(parsePrefs('{"navPos":"middle","navSize":"xl","panelPinned":"y"}')).toEqual({});
  });
  it("재생 배속 — 목록에 있는 값만", () => {
    expect(parsePrefs(serializePrefs({ playSpeed: 1.5 }))).toEqual({ playSpeed: 1.5 });
    expect(parsePrefs('{"playSpeed":3}')).toEqual({});
    expect(parsePrefs('{"playSpeed":"2"}')).toEqual({});
    expect(parsePrefs(serializePrefs({ followDot: false }))).toEqual({ followDot: false });
    expect(parsePrefs('{"followDot":"no"}')).toEqual({});
  });
  it("모양이 틀리면 버린다(fail-soft)", () => {
    expect(parsePrefs('{"navFolded":"yes","tlFolded":1,"lang":"ko"}')).toEqual({ lang: "ko" });
    expect(parsePrefs("{깨짐")).toEqual({});
  });
});
