import { describe, expect, it } from "vitest";
import { isAbsPath, refName, relRef, resolveRef, samePath, validRef } from "./ref";

describe("ref — 다른 저장 파일 경로", () => {
  it("같은 폴더·아래 폴더·위 폴더는 상대 경로(/)", () => {
    expect(relRef("C:\\arch\\hq.archyscape", "C:\\arch\\dc-a.archyscape")).toBe("dc-a.archyscape");
    expect(relRef("C:\\arch\\hq.archyscape", "C:\\arch\\racks\\rack-a.archyscape")).toBe("racks/rack-a.archyscape");
    expect(relRef("C:\\arch\\racks\\rack-a.archyscape", "C:\\arch\\hq.archyscape")).toBe("../hq.archyscape");
    expect(relRef("C:\\arch\\a\\x.archyscape", "C:\\arch\\b\\y.archyscape")).toBe("../b/y.archyscape");
  });

  it("Windows 는 대소문자·구분자를 가리지 않는다", () => {
    expect(relRef("c:/Arch/hq.archyscape", "C:\\arch\\Racks\\r.archyscape")).toBe("Racks/r.archyscape");
  });

  it("드라이브가 다르면 절대 경로 그대로", () => {
    expect(relRef("C:\\arch\\hq.archyscape", "D:\\other\\x.archyscape")).toBe("D:\\other\\x.archyscape");
    expect(relRef("C:\\arch\\hq.archyscape", "\\\\nas\\share\\x.archyscape")).toBe("\\\\nas\\share\\x.archyscape");
  });

  it("UNC·유닉스 경로", () => {
    expect(relRef("\\\\nas\\share\\a\\hq.archyscape", "\\\\nas\\share\\b\\x.archyscape")).toBe("../b/x.archyscape");
    expect(relRef("/home/me/hq.archyscape", "/home/me/sub/x.archyscape")).toBe("sub/x.archyscape");
  });

  it("ref → 열 경로(이 문서 폴더 기준, 문서 경로의 구분자)", () => {
    expect(resolveRef("C:\\arch\\hq.archyscape", "racks/rack-a.archyscape")).toBe("C:\\arch\\racks\\rack-a.archyscape");
    expect(resolveRef("C:\\arch\\racks\\rack-a.archyscape", "../hq.archyscape")).toBe("C:\\arch\\hq.archyscape");
    expect(resolveRef("C:\\arch\\hq.archyscape", "./x.archyscape")).toBe("C:\\arch\\x.archyscape");
    expect(resolveRef("/home/me/hq.archyscape", "../x.archyscape")).toBe("/home/x.archyscape");
    expect(resolveRef("\\\\nas\\share\\a\\hq.archyscape", "../b/x.archyscape")).toBe("\\\\nas\\share\\b\\x.archyscape");
    expect(resolveRef("C:\\arch\\hq.archyscape", "D:\\x.archyscape")).toBe("D:\\x.archyscape");
  });

  it("만들고 되찾으면 같은 파일", () => {
    const from = "C:\\Users\\me\\arch\\hq.archyscape";
    for (const t of ["C:\\Users\\me\\arch\\dc\\a.archyscape", "C:\\Users\\b.archyscape", "D:\\z.archyscape"]) {
      expect(samePath(resolveRef(from, relRef(from, t)), t)).toBe(true);
    }
  });

  it("같은 파일 비교", () => {
    expect(samePath("C:\\A\\b.archyscape", "c:/a/B.archyscape")).toBe(true);
    expect(samePath("C:\\a\\b.archyscape", "C:\\a\\c.archyscape")).toBe(false);
    expect(samePath("/a/B", "/a/b")).toBe(false);
  });

  it("값 검사·이름", () => {
    expect(validRef("racks/a.archyscape")).toBe(true);
    expect(validRef("")).toBe(false);
    expect(validRef("  ")).toBe(false);
    expect(validRef(3)).toBe(false);
    expect(validRef("a\nb")).toBe(false);
    expect(isAbsPath("racks/a")).toBe(false);
    expect(isAbsPath("C:\\a")).toBe(true);
    expect(refName("racks/Rack A.archyscape")).toBe("Rack A");
    expect(refName("..\\x.json")).toBe("x.json");
  });
});
