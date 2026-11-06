// 앱 설정(앱 상태 폴더의 prefs.json) — 지금은 화면 언어. 순수 함수, 깨진 파일은 기본값으로(fail-soft).

import { isLang, type Lang } from "../i18n";
import type { AttrMode } from "./attrs";

export const PREFS_FILE = "prefs.json";

export interface Prefs {
  /** 없으면 OS 언어를 따른다 */
  lang?: Lang;
  /** 속성 보이기 — 없으면 마우스 오버 */
  attrMode?: AttrMode;
}

export function parsePrefs(text: string | null): Prefs {
  if (!text) return {};
  try {
    const raw = JSON.parse(text) as Record<string, unknown>;
    const out: Prefs = {};
    if (isLang(raw?.lang)) out.lang = raw.lang;
    if (raw?.attrMode === "hover" || raw?.attrMode === "always") out.attrMode = raw.attrMode;
    return out;
  } catch {
    return {};
  }
}

export const serializePrefs = (p: Prefs) => JSON.stringify(p, null, 2) + "\n";
