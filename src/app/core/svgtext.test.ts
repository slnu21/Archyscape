import { describe, expect, it } from "vitest";
import { referencedIds, resolveCssVars } from "./svgtext";

describe("resolveCssVars", () => {
  const vars: Record<string, string> = { "--accent": " #3b6cf6", "--l-service": "#0f9d76" };
  const look = (n: string) => vars[n];
  it("값으로 바꾸고, 없으면 fallback, 그것도 없으면 그대로", () => {
    expect(resolveCssVars('<path fill="var(--l-service)"/>', look)).toBe('<path fill="#0f9d76"/>');
    expect(resolveCssVars("stroke: var( --accent );", look)).toBe("stroke: #3b6cf6;");
    expect(resolveCssVars("fill: var(--none, #fff)", look)).toBe("fill: #fff");
    expect(resolveCssVars("fill: var(--none)", look)).toBe("fill: var(--none)");
  });
});

describe("referencedIds", () => {
  it("url(#…) 와 href=\"#…\" 를 중복 없이", () => {
    const s = `<use href="#i-server"/><path marker-end="url(#arr)" style="fill: url('#grid')"/><use href="#i-server"/>`;
    expect(referencedIds(s).sort()).toEqual(["arr", "grid", "i-server"]);
    expect(referencedIds('<a href="https://x">')).toEqual([]);
  });
});
