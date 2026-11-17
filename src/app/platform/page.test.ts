import { describe, expect, it } from "vitest";
import { langPath, pageLang, takeExampleParam } from "./page";

describe("웹판 페이지 정보", () => {
  it("DOM 이 없으면(데스크톱 시험·CLI) 페이지 언어 없음", () => {
    expect(pageLang()).toBeNull();
    expect(langPath("en")).toBe("/en/");
  });

  it("?example= 을 읽고 주소에서 지운다(다른 질의·해시는 남김)", () => {
    const urls: string[] = [];
    const id = takeExampleParam({ pathname: "/ko/", search: "?example=dr-pair&x=1", hash: "#about" }, (u) => urls.push(u));
    expect(id).toBe("dr-pair");
    expect(urls).toEqual(["/ko/?x=1#about"]);
    expect(takeExampleParam({ pathname: "/en/", search: "?example=rack-42u", hash: "" }, (u) => urls.push(u))).toBe("rack-42u");
    expect(urls[1]).toBe("/en/");
    expect(takeExampleParam({ pathname: "/en/", search: "", hash: "" }, (u) => urls.push(u))).toBeNull();
    expect(urls).toHaveLength(2);
  });
});
