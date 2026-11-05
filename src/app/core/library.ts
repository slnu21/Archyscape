// 내 개체 라이브러리 — 여러 문서가 함께 쓰는 사용자 개체 정의 모음(앱 상태 폴더 library.json). 순수 함수.
// 문서에 넣을 때는 이름으로 맞춘다: 같은 이름의 종류가 이미 있으면 그것을 쓰고, 없으면 새로 만든다.

import { addCustomNode, addCustomType, customTypes } from "./custom";
import type { ArchyDoc, CustomType } from "./types";

export const LIBRARY_FILE = "library.json";
export const LIBRARY_MAX = 200;

export type CustomDef = Omit<CustomType, "id">;

const key = (label: string) => label.trim().toLowerCase();
const clean = (d: CustomDef): CustomDef => {
  const out: CustomDef = { label: d.label.trim(), base: d.base };
  if (d.icon) out.icon = d.icon;
  if (d.glyph) out.glyph = d.glyph;
  return out;
};

/** 깨졌거나 모르는 모양이면 건너뛴다(fail-soft) */
export function parseLibrary(text: string | null): CustomDef[] {
  if (!text) return [];
  try {
    const v = JSON.parse(text);
    const arr: unknown[] = Array.isArray(v) ? v : Array.isArray(v?.types) ? v.types : [];
    const out: CustomDef[] = [];
    for (const x of arr) {
      const d = x as Partial<CustomDef>;
      if (typeof d?.label === "string" && d.label.trim() && typeof d.base === "string") {
        out.push(clean({ label: d.label, base: d.base, icon: typeof d.icon === "string" ? d.icon : undefined, glyph: typeof d.glyph === "string" ? d.glyph : undefined }));
      }
    }
    return dedupe(out).slice(0, LIBRARY_MAX);
  } catch {
    return [];
  }
}

export const serializeLibrary = (lib: CustomDef[]) => JSON.stringify({ archyscapeLibrary: 1, types: lib }, null, 2) + "\n";

/** 같은 이름은 뒤의 것이 이긴다 */
function dedupe(lib: CustomDef[]): CustomDef[] {
  const m = new Map<string, CustomDef>();
  for (const d of lib) m.set(key(d.label), d);
  return [...m.values()];
}

/** 넣거나(같은 이름이면 바꿔) 맨 앞으로 */
export function putInLibrary(lib: CustomDef[], def: CustomDef): CustomDef[] {
  if (!def.label.trim()) return lib;
  return [clean(def), ...lib.filter((d) => key(d.label) !== key(def.label))].slice(0, LIBRARY_MAX);
}

export const removeFromLibrary = (lib: CustomDef[], label: string) => lib.filter((d) => key(d.label) !== key(label));

export const inLibrary = (lib: CustomDef[], label: string) => lib.some((d) => key(d.label) === key(label));

/** 문서에 아직 없는(이름 기준) 라이브러리 항목 — 팔레트에 따로 보여 줄 것 */
export const libraryOnly = (lib: CustomDef[], doc: ArchyDoc) => lib.filter((d) => !customTypes(doc).some((t) => key(t.label) === key(d.label)));

/** 라이브러리 정의를 문서 종류로 — 같은 이름이 있으면 그 id */
export function importDef(doc: ArchyDoc, def: CustomDef): { doc: ArchyDoc; id: string | null } {
  const found = customTypes(doc).find((t) => key(t.label) === key(def.label));
  if (found) return { doc, id: found.id };
  return addCustomType(doc, def);
}

/** 라이브러리 항목을 바로 놓기 — 종류가 없으면 만들고 요소를 놓는다(되돌리기 한 번) */
export function placeFromLibrary(doc: ArchyDoc, def: CustomDef, layer: string, at: { x: number; y: number }): { doc: ArchyDoc; id: string | null } {
  const t = importDef(doc, def);
  if (!t.id) return { doc, id: null };
  return addCustomNode(t.doc, t.id, layer, at);
}

/** 문서의 사용자 개체를 라이브러리 모양으로 */
export const defOf = (t: CustomType): CustomDef => clean(t);
