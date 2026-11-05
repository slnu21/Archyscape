import { describe, expect, it } from "vitest";
import { baseName, ensureExt, imageFileName, safeFileStem, windowTitle } from "./filename";

describe("filename", () => {
  it("baseName 은 / 와 \\ 둘 다", () => {
    expect(baseName("C:\\a\\b\\본사.archyscape")).toBe("본사.archyscape");
    expect(baseName("/tmp/x.json")).toBe("x.json");
    expect(baseName("solo")).toBe("solo");
  });
  it("safeFileStem 은 금지 문자·끝 점·빈 이름을 정리", () => {
    expect(safeFileStem('본사: IT/인프라 "v1"?')).toBe("본사 IT 인프라 v1");
    expect(safeFileStem("이름...  ")).toBe("이름");
    expect(safeFileStem("   ")).toBe("architecture");
    expect(safeFileStem("가".repeat(100))).toHaveLength(80);
  });
  it("ensureExt", () => {
    expect(ensureExt("C:/a/b", "archyscape")).toBe("C:/a/b.archyscape");
    expect(ensureExt("C:/a/b.ARCHYSCAPE", "archyscape")).toBe("C:/a/b.ARCHYSCAPE");
    expect(ensureExt("x.md", "md")).toBe("x.md");
  });
  it("windowTitle", () => {
    expect(windowTitle(null, "본사 IT 인프라", false)).toBe("본사 IT 인프라 — Archyscape");
    expect(windowTitle("D:\\x\\a.archyscape", "무시", true)).toBe("● a.archyscape — Archyscape");
    expect(windowTitle(null, "", false)).toBe("새 아키텍처 — Archyscape");
  });
});

describe("imageFileName", () => {
  it("제목과 무엇을 잇고 금지 문자를 지운다", () => {
    expect(imageFileName("본사 IT 인프라", "L1 인프라 장비", "png")).toBe("본사 IT 인프라 - L1 인프라 장비.png");
    expect(imageFileName("a/b:c", "분해도", "svg")).toBe("a b c - 분해도.svg");
  });
});
