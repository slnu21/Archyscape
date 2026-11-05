import { describe, expect, it } from "vitest";
import { addCustomType } from "./custom";
import { defOf, importDef, inLibrary, libraryOnly, parseLibrary, placeFromLibrary, putInLibrary, removeFromLibrary, serializeLibrary } from "./library";
import { nodeById } from "./query";
import { sampleDoc } from "./sample";

const cctv = { label: "CCTV", base: "workstation", icon: "camera" };
const plc = { label: "PLC", base: "server", glyph: "P" };

describe("라이브러리 목록", () => {
  it("넣으면 맨 앞, 같은 이름(대소문자 무시)은 바꾼다", () => {
    let lib = putInLibrary([], cctv);
    lib = putInLibrary(lib, plc);
    lib = putInLibrary(lib, { label: "cctv ", base: "note", icon: "key" });
    expect(lib).toEqual([{ label: "cctv", base: "note", icon: "key" }, plc]);
    expect(putInLibrary(lib, { label: " ", base: "x" })).toBe(lib);
  });
  it("빼기·있나", () => {
    const lib = [cctv, plc];
    expect(removeFromLibrary(lib, "cctv")).toEqual([plc]);
    expect(inLibrary(lib, "plc")).toBe(true);
    expect(inLibrary(lib, "NAS")).toBe(false);
  });
  it("저장했다 읽으면 같고, 깨진 내용은 건너뛴다", () => {
    expect(parseLibrary(serializeLibrary([cctv, plc]))).toEqual([cctv, plc]);
    expect(parseLibrary(null)).toEqual([]);
    expect(parseLibrary("{")).toEqual([]);
    expect(parseLibrary('[{"label":"A","base":"note"},{"label":""},{"base":"x"},3,{"label":"a","base":"server"}]')).toEqual([{ label: "a", base: "server" }]);
  });
});

describe("문서와 잇기", () => {
  const doc = sampleDoc();
  it("문서에 없는 항목만 따로", () => {
    const d = addCustomType(doc, { label: "cctv", base: "workstation" }).doc;
    expect(libraryOnly([cctv, plc], d)).toEqual([plc]);
  });
  it("가져오기 — 같은 이름이 있으면 그것, 없으면 새 종류", () => {
    const a = importDef(doc, cctv);
    expect(a.id).toBe("t-1");
    expect(a.doc.types).toEqual([{ id: "t-1", ...cctv }]);
    const again = importDef(a.doc, { ...cctv, icon: "key" });
    expect(again.doc).toBe(a.doc);
    expect(again.id).toBe("t-1");
  });
  it("바로 놓기 — 종류 추가와 요소 놓기를 한 번에", () => {
    const r = placeFromLibrary(doc, plc, "L1", { x: 100, y: 100 });
    const n = nodeById(r.doc, r.id!)!;
    expect([n.type, n.custom, n.name]).toEqual(["server", "t-1", "PLC 1"]);
    expect(r.doc.types).toHaveLength(1);
    const r2 = placeFromLibrary(r.doc, plc, "L1", { x: 300, y: 100 });
    expect(r2.doc.types).toHaveLength(1);
    expect(nodeById(r2.doc, r2.id!)!.name).toBe("PLC 2");
  });
  it("문서 종류 → 라이브러리 모양(id 없이)", () => {
    expect(defOf({ id: "t-3", label: " NAS ", base: "storage", glyph: "N" })).toEqual({ label: "NAS", base: "storage", glyph: "N" });
  });
});
