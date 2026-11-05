// 최근 파일·자동 저장(복구본) 동작. 복구본은 사용자의 파일을 덮지 않고 앱 데이터 폴더에 따로 쓴다.
// 저장·열기·새 문서·닫기(버리기)로 깨끗해지면 지운다. 복구 제안이 떠 있는 동안에는 복구본을 건드리지 않는다.

import { create } from "zustand";
import { baseName } from "../core/filename";
import { parseRecent, parseRecovery, pushRecent, RECENT_FILE, RECOVERY_FILE, removeRecent, serializeRecent, serializeRecovery, type Recovery } from "../core/session";
import type { ArchyDoc } from "../core/types";
import { readState, removeState, writeState } from "../platform/appstate";
import { confirmDiscard, inTauri } from "../platform/docio";
import { isDirty, useEditor } from "../store/editor";
import { showToast } from "./Toast";

export const AUTOSAVE_MS = 15000;

interface SessionState {
  recent: string[];
  /** 시작할 때 찾은 복구본 — 사용자가 고를 때까지 둔다 */
  offer: Recovery | null;
}

export const useSession = create<SessionState>(() => ({ recent: [], offer: null }));

/** 마지막으로 복구본에 쓴 문서 — 같은 문서를 다시 쓰지 않게 */
let written: ArchyDoc | null = null;

/** 시작할 때: 최근 목록과 복구본을 읽는다. 파일 연결로 받은 문서를 열기 **전에** 불러야 복구본이 지워지지 않는다. */
export async function initSession() {
  const [recent, rec] = await Promise.all([readState(RECENT_FILE), readState(RECOVERY_FILE)]);
  useSession.setState({ recent: parseRecent(recent), offer: parseRecovery(rec) });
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

/** 문서가 깨끗해졌을 때(저장·열기·새 문서) — 복구 제안이 떠 있으면 그 파일은 남긴다 */
export async function clearRecovery() {
  written = null;
  if (useSession.getState().offer) return;
  await removeState(RECOVERY_FILE);
}

/** 주기적으로: 저장 안 한 변경이 있으면 복구본을 쓴다 */
export async function autosaveNow(): Promise<boolean> {
  if (useSession.getState().offer) return false;
  const st = useEditor.getState();
  const doc = st.history.present;
  if (!isDirty(st)) {
    if (written) await clearRecovery();
    return false;
  }
  if (doc === written) return false;
  if (await writeState(RECOVERY_FILE, serializeRecovery({ doc, filePath: st.filePath, at: Date.now() }))) written = doc;
  return true;
}

/** 복구: 문서를 되살리되 "저장 안 됨" 상태로 — 원래 파일에 저장하려면 Ctrl+S */
export async function acceptRecovery() {
  const r = useSession.getState().offer;
  if (!r) return;
  // 제안이 떠 있는 동안 지금 문서를 고쳤다면 그 변경을 버릴지 먼저 묻는다
  if (isDirty(useEditor.getState()) && !(await confirmDiscard())) return;
  useSession.setState({ offer: null });
  const st = useEditor.getState();
  st.load(r.doc, r.filePath);
  // saved 를 다른 참조로 두면 isDirty — 복구한 내용은 아직 파일에 없다
  useEditor.setState({ saved: { ...r.doc } });
  written = null;
  showToast(`복구했어요: ${r.doc.title}${r.filePath ? ` · Ctrl+S 로 ${baseName(r.filePath)} 에 저장` : ""}`);
}

export async function dismissRecovery() {
  useSession.setState({ offer: null });
  written = null;
  await removeState(RECOVERY_FILE);
}
