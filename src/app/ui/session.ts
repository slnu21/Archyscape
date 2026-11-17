// 최근 파일·자동 저장(복구본) 동작. 복구본은 사용자의 파일을 덮지 않고 앱 데이터 폴더에 따로 쓴다.
// 저장·열기·새 문서·닫기(버리기)로 깨끗해지면 지운다. 복구 제안이 떠 있는 동안에는 복구본을 건드리지 않는다.

import { create } from "zustand";
import { baseName } from "../core/filename";
import { parseRecent, parseRecovery, pushRecent, RECENT_FILE, RECOVERY_FILE, removeRecent, serializeRecent, serializeRecovery, type Recovery } from "../core/session";
import { type CustomDef, LIBRARY_FILE, parseLibrary, putInLibrary, removeFromLibrary, serializeLibrary } from "../core/library";
import { parsePrefs, type Prefs, PREFS_FILE, serializePrefs } from "../core/prefs";
import type { Speed } from "../core/speed";
import type { ArchyDoc } from "../core/types";
import { detectLang, type Lang, setLang, tr } from "../i18n";
import type { AttrMode } from "../core/attrs";
import type { NavPos, NavSize } from "../core/layout";
import { readState, removeState, writeState } from "../platform/appstate";
import { confirmDiscard, inTauri } from "../platform/docio";
import { langPath, pageLang } from "../platform/page";
import { isDirty, useEditor } from "../store/editor";
import { showToast } from "./Toast";
import { anyDirty, dirtyTabDocs, restoreTabs } from "./tabs";

export const AUTOSAVE_MS = 15000;

interface SessionState {
  recent: string[];
  /** 내 개체 라이브러리 — 여러 문서가 함께 쓴다 */
  library: CustomDef[];
  /** 시작할 때 찾은 복구본 — 사용자가 고를 때까지 둔다 */
  offer: Recovery | null;
  /** 속성 보이기 — 앱 설정(prefs.json) */
  attrMode: AttrMode;
  vncViewer: string | null;
  hideIp: boolean;
  navFolded: boolean;
  tlFolded: boolean;
  /** 설정을 읽기 전에는 true(안내가 깜빡이지 않게) */
  introDone: boolean;
  panelPinned: boolean;
  paletteRail: boolean;
  navPos: NavPos;
  /** null = 창 크기를 따른다 */
  navSize: NavSize | null;
  /** 시나리오 재생 배속 */
  playSpeed: Speed;
  /** 분해도 점 따라가기 */
  followDot: boolean;
}

export const useSession = create<SessionState>(() => ({ recent: [], library: [], offer: null, attrMode: "hover", vncViewer: null, hideIp: false, navFolded: false, tlFolded: false, introDone: true, panelPinned: false, paletteRail: false, navPos: "br", navSize: null, playSpeed: 1, followDot: true }));

/** 마지막으로 복구본에 쓴 문서들 — 같은 문서를 다시 쓰지 않게 */
let written: ArchyDoc[] | null = null;

/** 시작할 때: 최근 목록과 복구본을 읽는다. 파일 연결로 받은 문서를 열기 **전에** 불러야 복구본이 지워지지 않는다. */
export async function initSession() {
  const [recent, rec, lib] = await Promise.all([readState(RECENT_FILE), readState(RECOVERY_FILE), readState(LIBRARY_FILE)]);
  useSession.setState({ recent: parseRecent(recent), offer: parseRecovery(rec), library: parseLibrary(lib) });
}

async function setRecent(list: string[]) {
  useSession.setState({ recent: list });
  await writeState(RECENT_FILE, serializeRecent(list));
}

/** 열거나 저장한 실제 파일 경로를 기억한다(브라우저 다운로드 이름은 경로가 아니라 제외) */
export async function rememberRecent(path: string | null) {
  if (!path || !inTauri()) return;
  await setRecent(pushRecent(useSession.getState().recent, path));
}

export const forgetRecent = (path: string) => setRecent(removeRecent(useSession.getState().recent, path));

async function setLibrary(list: CustomDef[]) {
  useSession.setState({ library: list });
  await writeState(LIBRARY_FILE, serializeLibrary(list));
}

/** 라이브러리에 넣기 — renamedFrom 이 있으면 옛 이름 항목은 뺀다 */
export function saveToLibrary(def: CustomDef, renamedFrom?: string) {
  let lib = useSession.getState().library;
  if (renamedFrom) lib = removeFromLibrary(lib, renamedFrom);
  return setLibrary(putInLibrary(lib, def));
}

export const dropFromLibrary = (label: string) => setLibrary(removeFromLibrary(useSession.getState().library, label));

/** 문서가 깨끗해졌을 때(저장·열기·새 문서) — 복구 제안이 떠 있으면 그 파일은 남긴다 */
export async function clearRecovery() {
  written = null;
  if (useSession.getState().offer) return;
  await removeState(RECOVERY_FILE);
}

/** 주기적으로: 저장 안 한 탭이 있으면 전부(지금 탭 먼저) 복구본에 쓴다 */
export async function autosaveNow(): Promise<boolean> {
  if (useSession.getState().offer) return false;
  const items = dirtyTabDocs();
  if (!items.length) {
    if (written) await clearRecovery();
    return false;
  }
  const docs = items.map((x) => x.doc);
  if (written && written.length === docs.length && written.every((d, i) => d === docs[i])) return false;
  if (await writeState(RECOVERY_FILE, serializeRecovery({ items, at: Date.now() }))) written = docs;
  return true;
}

/** 복구: 문서를 되살리되 "저장 안 됨" 상태로 — 첫 문서는 지금 탭에, 나머지는 새 탭에. 원래 파일에 저장하려면 Ctrl+S */
export async function acceptRecovery() {
  const r = useSession.getState().offer;
  if (!r) return;
  // 제안이 떠 있는 동안 지금 문서를 고쳤다면 그 변경을 버릴지 먼저 묻는다
  if (isDirty(useEditor.getState()) && !(await confirmDiscard())) return;
  useSession.setState({ offer: null });
  restoreTabs(r.items);
  written = null;
  const [first] = r.items;
  showToast(tr().recovery.restored(first.doc.title, first.filePath ? baseName(first.filePath) : undefined, r.items.length - 1));
}

export async function dismissRecovery() {
  useSession.setState({ offer: null });
  written = null;
  await removeState(RECOVERY_FILE);
}

/** 시작할 때(첫 화면 전에) — 고른 언어가 있으면 그것, 없으면 OS 언어. 속성 보이기 방식도. */
export async function loadPrefs() {
  const p = parsePrefs(await readState(PREFS_FILE));
  setLang(p.lang ?? detectLang(navigator.language));
  useSession.setState({ attrMode: p.attrMode ?? "hover", vncViewer: p.vncViewer ?? null, hideIp: !!p.hideIp, navFolded: !!p.navFolded, tlFolded: !!p.tlFolded, introDone: !!p.introDone, panelPinned: !!p.panelPinned, paletteRail: !!p.paletteRail, navPos: p.navPos ?? "br", navSize: p.navSize ?? null, playSpeed: p.playSpeed ?? 1, followDot: p.followDot ?? true });
}

/** 설정 한 가지를 바꾸고 기억한다 */
async function savePref(patch: Prefs) {
  const p = parsePrefs(await readState(PREFS_FILE));
  await writeState(PREFS_FILE, serializePrefs({ ...p, ...patch }));
}

export async function finishIntro() {
  useSession.setState({ introDone: true });
  await savePref({ introDone: true });
}

/** 레이어 지도·단계 목록 접기 — 기억한다 */
export async function chooseFold(which: "navFolded" | "tlFolded", folded: boolean) {
  useSession.setState({ [which]: folded });
  await savePref({ [which]: folded });
}

/** 화면 틀 배치(패널 고정·아이콘 막대·레이어 지도 자리와 크기) — 기억한다 */
export async function chooseLayout(patch: { panelPinned?: boolean; paletteRail?: boolean; navPos?: NavPos; navSize?: NavSize }) {
  useSession.setState(patch);
  await savePref(patch);
}

export async function choosePlaySpeed(playSpeed: Speed) {
  useSession.setState({ playSpeed });
  await savePref({ playSpeed });
}

export async function chooseFollowDot(followDot: boolean) {
  useSession.setState({ followDot });
  await savePref({ followDot });
}

export async function chooseAttrMode(attrMode: AttrMode) {
  useSession.setState({ attrMode });
  await savePref({ attrMode });
}

export async function chooseVncViewer(path: string | null) {
  useSession.setState({ vncViewer: path });
  await savePref({ vncViewer: path ?? undefined });
}

export async function chooseHideIp(hideIp: boolean) {
  useSession.setState({ hideIp });
  await savePref({ hideIp });
}

/** 언어 바꾸기 — 기억해 두고 화면을 다시 그린다 */
export async function chooseLanguage(lang: Lang) {
  const p = parsePrefs(await readState(PREFS_FILE));
  await writeState(PREFS_FILE, serializePrefs({ ...p, lang }));
  // 웹판: 그 언어 페이지로(소개 본문까지 그 언어). 저장 안 한 변경이 있으면 이동하지 않고 화면만 바꾼다
  const pl = pageLang();
  if (pl && pl !== lang) {
    if (!anyDirty()) return location.assign(langPath(lang));
    history.replaceState(null, "", langPath(lang) + location.hash);
    document.documentElement.dataset.pageLang = lang;
  }
  setLang(lang);
}