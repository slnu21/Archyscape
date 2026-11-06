// 파일 이름 계산 — 순수 문자열 로직(테스트 대상).

import { tr } from "../i18n";

export const DOC_EXT = "archyscape";

/** 경로의 마지막 조각 */
export const baseName = (path: string) => path.split(/[\\/]/).pop() ?? path;

/** 문서 제목 → 파일 이름으로 쓸 수 있게(Windows 금지 문자 제거, 빈 이름 방지) */
export function safeFileStem(title: string): string {
  const s = title
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[. ]+$/, "");
  return s.slice(0, 80) || "architecture";
}

/** 이미지 내보내기 파일 이름: "<문서 제목> - <무엇>.<ext>" */
export const imageFileName = (title: string, part: string, ext: string) => `${safeFileStem(`${title} - ${part}`)}.${ext}`;

/** 확장자가 없으면 붙인다(대소문자 무시) */
export function ensureExt(path: string, ext: string): string {
  return path.toLowerCase().endsWith(`.${ext.toLowerCase()}`) ? path : `${path}.${ext}`;
}

/** 창 제목: "● 이름 — Archyscape" (변경 있으면 점) */
export function windowTitle(filePath: string | null, title: string, dirty: boolean): string {
  const name = filePath ? baseName(filePath) : title || tr().doc.newTitle;
  return `${dirty ? "● " : ""}${name} — Archyscape`;
}
