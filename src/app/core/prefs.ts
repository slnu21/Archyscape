// 앱 설정(앱 상태 폴더의 prefs.json) — 지금은 화면 언어. 순수 함수, 깨진 파일은 기본값으로(fail-soft).

import { isLang, type Lang } from "../i18n";
import type { AttrMode } from "./attrs";

export const PREFS_FILE = "prefs.json";

export interface Prefs {
  /** 없으면 OS 언어를 따른다 */
  lang?: Lang;
  /** 속성 보이기 — 없으면 마우스 오버 */
  attrMode?: AttrMode;
  /** VNC 뷰어 exe 절대 경로 — 없으면 vnc:// 에 연결된 프로그램 */
  vncViewer?: string;
  /** 내보내기에서 IP 숨기기 */
  hideIp?: boolean;
  /** 레이어 지도 접기 */
  navFolded?: boolean;
  /** 시나리오 단계 목록 접기 */
  tlFolded?: boolean;
  /** 첫 실행 안내를 봤다 */
  introDone?: boolean;
}

export function parsePrefs(text: string | null): Prefs {
  if (!text) return {};
  try {
    const raw = JSON.parse(text) as Record<string, unknown>;
    const out: Prefs = {};
    if (isLang(raw?.lang)) out.lang = raw.lang;
    if (raw?.attrMode === "hover" || raw?.attrMode === "always") out.attrMode = raw.attrMode;
    if (typeof raw?.vncViewer === "string" && raw.vncViewer) out.vncViewer = raw.vncViewer;
    if (typeof raw?.hideIp === "boolean") out.hideIp = raw.hideIp;
    if (typeof raw?.navFolded === "boolean") out.navFolded = raw.navFolded;
    if (typeof raw?.tlFolded === "boolean") out.tlFolded = raw.tlFolded;
    if (typeof raw?.introDone === "boolean") out.introDone = raw.introDone;
    return out;
  } catch {
    return {};
  }
}

export const serializePrefs = (p: Prefs) => JSON.stringify(p, null, 2) + "\n";
