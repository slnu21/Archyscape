// 앱 설정(앱 상태 폴더의 prefs.json) — 화면 언어·화면 틀 배치 등. 순수 함수, 깨진 파일은 기본값으로(fail-soft).

import { isLang, type Lang } from "../i18n";
import type { AttrMode } from "./attrs";
import { isSpeed, type Speed } from "./speed";
import { isNavPos, type NavPos, type NavSize } from "./layout";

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
  /** 속성 패널을 늘 옆에 붙여 두기 — 없으면 고를 때만 뜬다 */
  panelPinned?: boolean;
  /** 팔레트를 아이콘 막대로 */
  paletteRail?: boolean;
  /** 레이어 지도 자리·크기 — 없으면 아래 오른쪽, 크기는 창 크기를 따른다 */
  navPos?: NavPos;
  navSize?: NavSize;
  /** 시나리오 재생 배속 — 없으면 1 */
  playSpeed?: Speed;
  /** 분해도를 확대해 둔 채 재생하면 점을 따라 화면 이동 — 없으면 켬 */
  followDot?: boolean;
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
    if (typeof raw?.panelPinned === "boolean") out.panelPinned = raw.panelPinned;
    if (typeof raw?.paletteRail === "boolean") out.paletteRail = raw.paletteRail;
    if (isNavPos(raw?.navPos)) out.navPos = raw.navPos;
    if (raw?.navSize === "s" || raw?.navSize === "l") out.navSize = raw.navSize;
    if (isSpeed(raw?.playSpeed)) out.playSpeed = raw.playSpeed;
    if (typeof raw?.followDot === "boolean") out.followDot = raw.followDot;
    return out;
  } catch {
    return {};
  }
}

export const serializePrefs = (p: Prefs) => JSON.stringify(p, null, 2) + "\n";
