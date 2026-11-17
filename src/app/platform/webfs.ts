// 웹판 파일 핸들 — File System Access API(크롬·엣지)로 연 파일을 그 자리에 다시 저장하고, 고친 시각을 읽는다.
// 핸들은 이 탭의 메모리에만 둔다(새로 고치면 다시 열어야 함). 앱 코드에는 "경로" 대신 `web:<번호>/<파일 이름>` 을 준다 —
// baseName·제목 표시는 그대로 되고, 데스크톱 경로와 섞이지 않는다. 지원하지 않는 브라우저는 docio 가 파일 input·다운로드로 대신한다.

import { tr } from "../i18n";

export const WEB_PREFIX = "web:";

/** 쓰는 부분만 — lib.dom 에 피커 함수 타입이 없어 최소 모양을 둔다(시험에서는 가짜 핸들) */
export interface WebFileHandle {
  readonly name: string;
  getFile(): Promise<{ text(): Promise<string>; lastModified: number; name: string }>;
  createWritable(): Promise<{ write(data: string | Blob): Promise<void>; close(): Promise<void> }>;
  isSameEntry?(other: WebFileHandle): Promise<boolean>;
}

interface PickerType {
  description: string;
  accept: Record<string, string[]>;
}
interface Pickers {
  showOpenFilePicker?: (o: { multiple?: boolean; types?: PickerType[]; excludeAcceptAllOption?: boolean }) => Promise<WebFileHandle[]>;
  showSaveFilePicker?: (o: { suggestedName?: string; types?: PickerType[] }) => Promise<WebFileHandle>;
}

const g = () => globalThis as unknown as Pickers;
const handles = new Map<string, WebFileHandle>();
let seq = 0;

export const isWebPath = (p: string | null | undefined): p is string => !!p && p.startsWith(WEB_PREFIX);
export const hasFilePicker = () => typeof g().showOpenFilePicker === "function" && typeof g().showSaveFilePicker === "function";
export const handleOf = (path: string | null | undefined) => (path ? handles.get(path) ?? null : null);

/** 사용자가 대화상자를 닫았다(AbortError) — 오류가 아니라 취소 */
const isAbort = (e: unknown) => e instanceof Error && e.name === "AbortError";

/** 핸들을 등록하고 경로를 준다 — 이미 연 같은 파일이면 그 경로(탭이 겹치지 않게) */
export async function register(h: WebFileHandle): Promise<string> {
  for (const [p, known] of handles) {
    if (known === h) return p;
    try {
      if (known.isSameEntry && (await known.isSameEntry(h))) return p;
    } catch {
      /* 비교 실패 = 다른 파일로 본다 */
    }
  }
  const p = `${WEB_PREFIX}${++seq}/${h.name}`;
  handles.set(p, h);
  return p;
}

/** 열기 대화상자 → { 경로, 글자 }. 취소면 null */
export async function pickOpen(types: PickerType[]): Promise<{ path: string; name: string; text: string } | null> {
  let picked: WebFileHandle[];
  try {
    picked = await g().showOpenFilePicker!({ multiple: false, types });
  } catch (e) {
    if (isAbort(e)) return null;
    throw e;
  }
  const h = picked[0];
  if (!h) return null;
  const file = await h.getFile();
  return { path: await register(h), name: file.name, text: await file.text() };
}

/** 저장 대화상자 → 경로. 취소면 null */
export async function pickSave(suggestedName: string, types: PickerType[]): Promise<string | null> {
  try {
    return await register(await g().showSaveFilePicker!({ suggestedName, types }));
  } catch (e) {
    if (isAbort(e)) return null;
    throw e;
  }
}

function need(path: string): WebFileHandle {
  const h = handles.get(path);
  if (!h) throw new Error(tr().file.notOpenHere(path.slice(path.indexOf("/") + 1)));
  return h;
}

export async function readText(path: string): Promise<string> {
  return (await need(path).getFile()).text();
}

export async function writeData(path: string, data: string | Blob): Promise<void> {
  const w = await need(path).createWritable();
  try {
    await w.write(data);
  } finally {
    await w.close();
  }
}

/** 고친 시각(ms). 핸들이 없거나 읽을 수 없으면 null */
export async function mtime(path: string): Promise<number | null> {
  const h = handles.get(path);
  if (!h) return null;
  try {
    return (await h.getFile()).lastModified;
  } catch {
    return null;
  }
}

/** 시험용 — 등록한 핸들 비우기 */
export function resetWebFiles() {
  handles.clear();
  seq = 0;
}
