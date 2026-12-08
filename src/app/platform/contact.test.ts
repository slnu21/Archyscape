import { describe, expect, it } from "vitest";
import { CONTACT_EMAIL, contactMailto, MAIL_TAG, mailto } from "./contact";

const paramsOf = (link: string) => new URLSearchParams(link.slice(link.indexOf("?") + 1));

describe("문의 메일 링크", () => {
  it("앱 전용 주소", () => {
    expect(CONTACT_EMAIL).toBe("archy@ondolworks.com");
  });

  it("제목·본문을 인코딩한다(한글·줄바꿈·&)", () => {
    const link = mailto("[Archyscape] 문의 & 제안", "첫 줄\n둘째 줄");
    expect(link.startsWith(`mailto:${CONTACT_EMAIL}?subject=`)).toBe(true);
    expect(link).not.toMatch(/[가-힣\n ]/);
    const p = paramsOf(link);
    expect(p.get("subject")).toBe("[Archyscape] 문의 & 제안");
    expect(p.get("body")).toBe("첫 줄\n둘째 줄");
  });

  it("본문이 없으면 subject 만", () => {
    expect([...paramsOf(mailto("hi")).keys()]).toEqual(["subject"]);
  });

  it("문의 링크는 [Archyscape] 말머리", () => {
    expect(paramsOf(contactMailto("문의")).get("subject")).toBe(`${MAIL_TAG} 문의`);
    expect(paramsOf(contactMailto("Contact")).get("subject")).toBe("[Archyscape] Contact");
  });
});
