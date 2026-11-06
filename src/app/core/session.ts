// 세션 사이에 남기는 것 — 최근 파일 목록과 자동 저장 복구본. 전부 순수 함수(저장은 platform/appstate).

import { tr } from "../i18n";
import { parseDoc, serializeDoc } from "./serialize";
import type { ArchyDoc } from "./types";

export const RECENT_FILE = "recent.json";
export const RECOVERY_FILE = "recovery.archyscape";
export const RECENT_MAX = 8;

/** Windows 경로 비교 — 대소문자·구분자 차이는 같은 파일 */
const samePath = (a: string, b: string) => a.replace(/\//g, "\\").toLowerCase() === b.replace(/\//g, "\\").toLowerCase();

/** 맨 앞에 넣고 중복은 지운다 */
export function pushRecent(list: string[], path: string, max = RECENT_MAX): string[] {
  if (!path) return list;
  return [path, ...list.filter((p) => !samePath(p, path))].slice(0, max);
}

export const removeRecent = (list: string[], path: string): string[] => list.filter((p) => !samePath(p, path));

/** 깨진 내용이면 빈 목록(fail-soft) */
export function parseRecent(text: string | null): string[] {
  if (!text) return [];
  try {
    const v = JSON.parse(text);
    return Array.isArray(v) ? v.filter((p): p is string => typeof p === "string" && p.length > 0).slice(0, RECENT_MAX) : [];
  } catch {
    return [];
  }
}

export const serializeRecent = (list: string[]) => JSON.stringify(list, null, 2) + "\n";

/** 복구본 — 문서와 함께 원래 파일 경로·저장 시각을 담는다 */
export interface Recovery {
  doc: ArchyDoc;
  filePath: string | null;
  /** ms since epoch */
  at: number;
}

export function serializeRecovery(r: Recovery): string {
  return JSON.stringify({ recovery: 1, filePath: r.filePath, at: r.at, doc: JSON.parse(serializeDoc(r.doc)) }, null, 2) + "\n";
}

/** 깨졌거나 문서가 유효하지 않으면 null — 복구 제안을 하지 않는다 */
export function parseRecovery(text: string | null): Recovery | null {
  if (!text) return null;
  try {
    const v = JSON.parse(text);
    if (!v || v.recovery !== 1 || typeof v.at !== "number") return null;
    const r = parseDoc(JSON.stringify(v.doc));
    if (!r.ok) return null;
    return { doc: r.doc, filePath: typeof v.filePath === "string" && v.filePath ? v.filePath : null, at: v.at };
  } catch {
    return null;
  }
}

/** "11월 5일 21:30" — 복구 안내용 */
export function formatWhen(at: number, now = Date.now()): string {
  const d = new Date(at);
  const hm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  const n = new Date(now);
  const sameDay = d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
  return sameDay ? tr().when.today(hm) : tr().when.day(d.getMonth() + 1, d.getDate(), hm);
}

/**
 * 열어 둔 파일이 밖에서 바뀌었나 — 마지막으로 열거나 저장한 시각(known)보다 새롭고, 사용자가 "무시"한 그 시각이 아니면.
 * 시각을 모르면(아직 안 읽음·파일 없음) 판단하지 않는다.
 */
export function isExternalChange(known: number | null, current: number | null, dismissed: number | null): boolean {
  return known !== null && current !== null && current > known && current !== dismissed;
}