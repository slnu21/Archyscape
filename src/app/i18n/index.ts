// 화면 언어 — 한국어(기본)·영어. DOM·React 를 모르는 순수 모듈이라 core·CLI 도 쓴다(CLI 는 바꾸지 않으니 늘 한국어).
// 언어를 바꾸면 앱이 화면을 통째로 다시 그린다(main.tsx 가 구독) — 그래서 컴포넌트는 그때그때 tr() 을 읽으면 된다.

import { NODE_TYPES } from "../core/catalog";
import { en } from "./en";
import { type Dict, ko } from "./ko";

export type { Dict };
export type Lang = "ko" | "en";
export const LANGS: Lang[] = ["ko", "en"];
export const DICTS: Record<Lang, Dict> = { ko, en };

let lang: Lang = "ko";
const subs = new Set<() => void>();

export const getLang = () => lang;
export const tr = (): Dict => DICTS[lang];

export function setLang(l: Lang) {
  if (l === lang) return;
  lang = l;
  subs.forEach((f) => f());
}

export function subscribeLang(f: () => void) {
  subs.add(f);
  return () => void subs.delete(f);
}

/** 브라우저·OS 언어 → 앱 언어. 한국어가 아니면 영어 */
export const detectLang = (navLang: string | undefined): Lang => (/^ko\b/i.test(navLang ?? "") ? "ko" : "en");

export const isLang = (v: unknown): v is Lang => v === "ko" || v === "en";

/** 요소 종류 이름 — 모르는 종류는 그 이름 그대로 */
export const typeLabel = (type: string) => tr().types[type] ?? NODE_TYPES[type]?.label ?? type;
export const catLabel = (cat: string) => tr().cats[cat] ?? cat;
export const layerKindLabel = (k: string) => tr().layerKinds[k] ?? k;
export const edgeKindLabel = (k: string) => tr().edgeKinds[k] ?? k;
export const linkKindLabel = (k: string) => tr().linkKinds[k] ?? k;
