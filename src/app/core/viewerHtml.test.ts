import { describe, expect, it } from "vitest";
import { sampleDoc } from "./sample";
import { parseDoc } from "./serialize";
import { embedCode, embedJson, parseViewerHash, VIEWER_DOC_ID, VIEWER_LINKED_ID, viewerHash, viewerHtml } from "./viewerHtml";

describe("viewerHtml", () => {
  const doc = { ...sampleDoc(), title: 'A<b>&"제목"</script>' };
  const html = viewerHtml(doc, 'console.log("</script>")', "a::after{content:'</style>'}");
  it("문서·코드가 태그를 닫지 못한다", () => {
    expect(html.match(/<\/script>/g)).toHaveLength(2); // 문서 JSON 블록과 코드 블록의 진짜 닫는 태그만
    expect(html.match(/<\/style>/g)).toHaveLength(1);
    expect(html).toContain("<title>A&lt;b&gt;&amp;&quot;제목&quot;&lt;/script&gt; — Archyscape 뷰어</title>");
  });
  it("넣은 문서를 그대로 꺼낼 수 있다", () => {
    const m = new RegExp(`<script type="application/json" id="${VIEWER_DOC_ID}">([\\s\\S]*?)</script>`).exec(html)!;
    const r = parseDoc(m[1]);
    expect(r.ok && r.doc).toEqual(doc);
  });
  it("시작 화면 # 은 주소에 # 이 없을 때만", () => {
    expect(viewerHtml(doc, "", "", "#mode=explode")).toContain(`if (!location.hash) history.replaceState(null, "", "#mode=explode");`);
    expect(viewerHtml(doc, "", "")).not.toContain("replaceState");
    expect(viewerHtml(doc, "", "", "#</script>")).not.toContain("#</script>");
  });
  it("연결 파일 묶음은 따로 — 없으면 블록도 없다", () => {
    expect(html).not.toContain(VIEWER_LINKED_ID);
    const child = { ...sampleDoc(), title: "</script>랙" };
    const linked = { root: "hq.archyscape", files: [{ key: "racks/r.archyscape", doc: child }], links: { "hq.archyscape": { "rack-a": "racks/r.archyscape" } } };
    const h = viewerHtml(doc, "", "", "", linked);
    const m = new RegExp(`<script type="application/json" id="${VIEWER_LINKED_ID}">([\\s\\S]*?)</script>`).exec(h)!;
    expect(JSON.parse(m[1])).toEqual(linked);
    expect(viewerHtml(doc, "", "", "", { ...linked, files: [] })).not.toContain(VIEWER_LINKED_ID);
  });
  it("embedJson·embedCode", () => {
    expect(JSON.parse(embedJson(JSON.stringify({ a: "</script><!--" })))).toEqual({ a: "</script><!--" });
    expect(embedCode("x</SCRIPT>y", "script")).toBe("x<\\/SCRIPT>y");
  });
});

describe("뷰어 주소(#)", () => {
  it("읽고 쓰면 같다", () => {
    const v = { mode: "explode" as const, file: "racks/r 1.archyscape", layer: "L2", sel: "vm-db", impact: "ups-1", scenario: "s1", step: 3 };
    expect(parseViewerHash(viewerHash(v))).toEqual(v);
    expect(viewerHash({ mode: "layer" })).toBe("");
  });
  it("모르는 값은 무시", () => {
    expect(parseViewerHash("#mode=zz&step=-1&x=1")).toEqual({ mode: "layer" });
    expect(parseViewerHash("")).toEqual({ mode: "layer" });
    expect(parseViewerHash("#layer=L%20x&step=0")).toEqual({ mode: "layer", layer: "L x", step: 0 });
  });
});
