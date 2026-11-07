// 인터랙티브 뷰어 내보내기 — 문서 + 뷰어 번들(JS·CSS)을 파일 하나로. 순수 함수.
// 문서·코드 안의 "</script" 가 태그를 닫지 않게 이스케이프한다.

import { getLang, tr } from "../i18n";
import { serializeDoc } from "./serialize";
import type { ArchyDoc } from "./types";

export const VIEWER_DOC_ID = "archy-doc";
/** 연결 파일 묶음(있을 때만) — 맨 위 문서는 VIEWER_DOC_ID 그대로라 옛 뷰어 형식과 같다 */
export const VIEWER_LINKED_ID = "archy-linked";

export interface ViewerLinked {
  /** 맨 위 문서의 key */
  root: string;
  /** 맨 위 문서를 뺀 연결 파일 */
  files: { key: string; doc: ArchyDoc }[];
  /** 파일 key → 요소 id → 연결된 파일 key */
  links: Record<string, Record<string, string>>;
}

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** <script type="application/json"> 안에 넣을 JSON — "<" 와 줄 구분 문자(U+2028/2029)를 유니코드 이스케이프로(JSON 으로는 같은 값) */
const LS = String.fromCharCode(0x2028), PS = String.fromCharCode(0x2029);
export const embedJson = (json: string) => json.replace(/</g, "\\u003c").split(LS).join("\\u2028").split(PS).join("\\u2029");

/** 인라인 스크립트·스타일 안의 닫는 태그를 끊는다 */
export const embedCode = (code: string, tag: "script" | "style") => code.replace(new RegExp(`</(${tag})`, "gi"), "<\\/$1");

/** startHash: 주소에 # 이 없을 때 시작할 화면(viewerHash 결과) */
export function viewerHtml(doc: ArchyDoc, js: string, css: string, startHash = "", linked?: ViewerLinked): string {
  return [
    "<!doctype html>",
    `<html lang="${getLang()}">`,
    "<head>",
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<meta name="generator" content="Archyscape">',
    `<title>${escapeHtml(tr().viewer.title(doc.title))}</title>`,
    `<style>${embedCode(css, "style")}</style>`,
    "</head>",
    "<body>",
    '<div id="root"></div>',
    startHash ? `<script>if (!location.hash) history.replaceState(null, "", ${embedJson(JSON.stringify(startHash))});</script>` : "",
    `<script type="application/json" id="${VIEWER_DOC_ID}">${embedJson(serializeDoc(doc))}</script>`,
    linked && linked.files.length ? `<script type="application/json" id="${VIEWER_LINKED_ID}">${embedJson(JSON.stringify(linked))}</script>` : "",
    `<script>${embedCode(js, "script")}</script>`,
    "</body>",
    "</html>",
    "",
  ].join("\n");
}

/** 뷰어 상태 중 주소(#)로 남기는 것 — 링크로 같은 화면을 다시 열 수 있게 */
export interface ViewerLink {
  mode: "layer" | "explode";
  /** 연결 파일 key(맨 위 문서면 없음) */
  file?: string;
  layer?: string;
  sel?: string;
  impact?: string;
  scenario?: string;
  step?: number;
}

export function parseViewerHash(hash: string): ViewerLink {
  const p = new URLSearchParams(hash.replace(/^#/, ""));
  const step = Number(p.get("step"));
  const out: ViewerLink = { mode: p.get("mode") === "explode" ? "explode" : "layer" };
  for (const k of ["file", "layer", "sel", "impact", "scenario"] as const) {
    const v = p.get(k);
    if (v) out[k] = v;
  }
  if (p.has("step") && Number.isInteger(step) && step >= 0) out.step = step;
  return out;
}

export function viewerHash(v: ViewerLink): string {
  const p = new URLSearchParams();
  if (v.mode === "explode") p.set("mode", "explode");
  for (const k of ["file", "layer", "sel", "impact", "scenario"] as const) if (v[k]) p.set(k, v[k]!);
  if (v.step !== undefined && v.step >= 0) p.set("step", String(v.step));
  const s = p.toString();
  return s ? `#${s}` : "";
}
