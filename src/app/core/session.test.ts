import { describe, expect, it } from "vitest";
import { sampleDoc } from "./sample";
import { formatWhen, isExternalChange, parseRecent, parseRecovery, pushRecent, RECENT_MAX, removeRecent, serializeRecent, serializeRecovery } from "./session";

describe("최근 파일", () => {
  it("맨 앞에 넣고 같은 파일(대소문자·구분자 무시)은 하나만", () => {
    let l = pushRecent([], "C:\\문서\\a.archyscape");
    l = pushRecent(l, "C:\\문서\\b.archyscape");
    l = pushRecent(l, "c:/문서/A.archyscape");
    expect(l).toEqual(["c:/문서/A.archyscape", "C:\\문서\\b.archyscape"]);
  });
  it(`최대 ${RECENT_MAX}개`, () => {
    let l: string[] = [];
    for (let i = 0; i < 12; i++) l = pushRecent(l, `C:/x/${i}.archyscape`);
    expect(l).toHaveLength(RECENT_MAX);
    expect(l[0]).toBe("C:/x/11.archyscape");
  });
  it("빼기·빈 경로 무시", () => {
    expect(removeRecent(["C:/a", "C:/b"], "c:\\A")).toEqual(["C:/b"]);
    const l = ["C:/a"];
    expect(pushRecent(l, "")).toBe(l);
  });
  it("읽기는 fail-soft, 저장했다 읽으면 같다", () => {
    expect(parseRecent(null)).toEqual([]);
    expect(parseRecent("{깨짐")).toEqual([]);
    expect(parseRecent('{"a":1}')).toEqual([]);
    expect(parseRecent('["C:/a", 3, "", null, "C:/b"]')).toEqual(["C:/a", "C:/b"]);
    expect(parseRecent(serializeRecent(["C:/한글 폴더/a.archyscape"]))).toEqual(["C:/한글 폴더/a.archyscape"]);
  });
});

describe("복구본", () => {
  const doc = { ...sampleDoc(), title: "고치던 문서" };
  it("저장했다 읽으면 문서·경로·시각이 같다", () => {
    const r = parseRecovery(serializeRecovery({ doc, filePath: "C:/문서/a.archyscape", at: 1762345678000 }));
    expect(r?.doc).toEqual(doc);
    expect(r?.filePath).toBe("C:/문서/a.archyscape");
    expect(r?.at).toBe(1762345678000);
    expect(parseRecovery(serializeRecovery({ doc, filePath: null, at: 1 }))?.filePath).toBeNull();
  });
  it("깨졌거나 문서가 유효하지 않으면 null", () => {
    expect(parseRecovery(null)).toBeNull();
    expect(parseRecovery("x")).toBeNull();
    expect(parseRecovery('{"recovery":2,"at":1,"doc":{}}')).toBeNull();
    const bad = JSON.parse(serializeRecovery({ doc, filePath: null, at: 1 }));
    bad.doc.layers = [];
    expect(parseRecovery(JSON.stringify(bad))).toBeNull();
  });
  it("시각 표시 — 오늘이면 '오늘'", () => {
    const now = new Date(2026, 10, 5, 22, 0).getTime();
    expect(formatWhen(new Date(2026, 10, 5, 9, 7).getTime(), now)).toBe("오늘 09:07");
    expect(formatWhen(new Date(2026, 10, 4, 23, 30).getTime(), now)).toBe("11월 4일 23:30");
  });
});

describe("isExternalChange", () => {
  it("열거나 저장한 뒤 더 새로워졌고 무시한 시각이 아니면", () => {
    expect(isExternalChange(100, 200, null)).toBe(true);
    expect(isExternalChange(100, 100, null)).toBe(false);
    expect(isExternalChange(100, 200, 200)).toBe(false);
    expect(isExternalChange(100, 300, 200)).toBe(true); // 무시한 뒤 또 바뀜
    expect(isExternalChange(null, 200, null)).toBe(false);
    expect(isExternalChange(100, null, null)).toBe(false); // 파일이 사라짐 — 다시 불러올 수 없다
  });
});
