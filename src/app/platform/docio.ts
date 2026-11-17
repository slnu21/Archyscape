// 파일 입출력 브리지. Tauri 에서는 대화상자 + Rust 커맨드(파일 I/O 는 Rust 로 — CLAUDE.md),
// 브라우저(웹판)에서는 File System Access API(크롬·엣지, webfs.ts)로 열고 그 자리에 저장하고,
// 그것이 없는 브라우저는 파일 선택 input 과 다운로드로 대신한다.

import { invoke } from "@tauri-apps/api/core";
import { ask, open, save } from "@tauri-apps/plugin-dialog";
import { DOC_EXT, ensureExt, safeFileStem } from "../core/filename";
import { tr } from "../i18n";
import { parseDoc, serializeDoc } from "../core/serialize";
import type { ArchyDoc } from "../core/types";
import * as webfs from "./webfs";

export const inTauri = () => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

const docFilter = () => [{ name: tr().doc.fileFilter, extensions: [DOC_EXT] }];
/** 웹판 피커의 파일 종류 — .archyscape 는 JSON */
const webDocTypes = () => [{ description: tr().doc.fileFilter, accept: { "application/json": [`.${DOC_EXT}`] } }];

/** 연결할 다른 저장 파일 고르기 — 경로만(읽지 않음). 브라우저에서는 경로를 알 수 없어 null */
export async function pickDocPath(): Promise<string | null> {
  if (!inTauri()) return null;
  const p = await open({ multiple: false, directory: false, filters: docFilter() });
  return !p || Array.isArray(p) ? null : p;
}

/** 가져올 표 파일(CSV·TSV) 고르기 → 이름과 글자. UTF-8 이 아니면 EUC-KR(한국어 엑셀 기본)로 읽는다. 취소면 null. */
export async function pickTableFile(): Promise<{ name: string; text: string } | null> {
  let name: string, bytes: ArrayBuffer;
  if (inTauri()) {
    const path = await open({ multiple: false, directory: false, filters: [{ name: "CSV", extensions: ["csv", "tsv", "txt"] }] });
    if (!path || Array.isArray(path)) return null;
    name = path;
    bytes = await invoke<ArrayBuffer>("read_binary_file", { path });
  } else {
    const file = await pickBrowserFile(".csv,.tsv,.txt,text/csv");
    if (!file) return null;
    name = file.name;
    bytes = await file.arrayBuffer();
  }
  return { name, text: decodeTable(new Uint8Array(bytes)) };
}

export function decodeTable(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("euc-kr").decode(bytes);
  }
}

export class DocError extends Error {
  constructor(
    message: string,
    public details: string[] = [],
  ) {
    super(message);
  }
}

function parseOrThrow(text: string, name: string): ArchyDoc {
  const r = parseDoc(text);
  if (!r.ok) throw new DocError(tr().doc.cannotOpen(name), r.errors);
  return r.doc;
}

/** 열기 대화상자 → 문서. 취소면 null. */
export async function openDocument(): Promise<{ doc: ArchyDoc; path: string | null } | null> {
  if (inTauri()) {
    const path = await open({ multiple: false, directory: false, filters: docFilter() });
    if (!path || Array.isArray(path)) return null;
    return { doc: await readDocument(path), path };
  }
  if (webfs.hasFilePicker()) {
    const r = await webfs.pickOpen(webDocTypes());
    return r && { doc: parseOrThrow(r.text, r.name), path: r.path };
  }
  const file = await pickBrowserFile(`.${DOC_EXT},application/json`);
  if (!file) return null;
  return { doc: parseOrThrow(await file.text(), file.name), path: null };
}

export async function readDocument(path: string): Promise<ArchyDoc> {
  const text = inTauri() ? await invoke<string>("read_text_file", { path }) : await webfs.readText(path);
  return parseOrThrow(text, path);
}

/** 저장. path 가 없거나 saveAs 면 대화상자. 저장한 경로(브라우저는 파일 이름)를 돌려준다, 취소면 null. */
export async function saveDocument(doc: ArchyDoc, path: string | null, saveAs = false): Promise<string | null> {
  const text = serializeDoc(doc);
  if (!inTauri()) {
    const name = `${safeFileStem(doc.title)}.${DOC_EXT}`;
    if (webfs.hasFilePicker()) {
      // 이 탭에서 연(저장한) 파일이면 그 자리에, 아니면 저장 대화상자
      const target = !saveAs && webfs.handleOf(path) ? path! : await webfs.pickSave(name, webDocTypes());
      if (!target) return null;
      await webfs.writeData(target, text);
      return target;
    }
    download(name, text, "application/json");
    return name;
  }
  let target = path;
  if (!target || saveAs) {
    const picked = await save({ filters: docFilter(), defaultPath: path ?? `${safeFileStem(doc.title)}.${DOC_EXT}` });
    if (!picked) return null;
    target = ensureExt(picked, DOC_EXT);
  }
  await invoke("write_text_file", { path: target, contents: text });
  return target;
}

/** 새 문서 파일 위치 고르기(저장 대화상자, 이름 제안) — 브라우저에서는 null */
export async function pickSaveDocPath(defaultPath: string): Promise<string | null> {
  if (!inTauri()) return null;
  const picked = await save({ filters: docFilter(), defaultPath });
  return picked ? ensureExt(picked, DOC_EXT) : null;
}

/** 문서를 그 경로에 쓴다(묻지 않음) */
export async function writeDocument(doc: ArchyDoc, path: string): Promise<void> {
  if (!inTauri()) return webfs.writeData(path, serializeDoc(doc));
  await invoke("write_text_file", { path, contents: serializeDoc(doc) });
}

/** 예/아니오 확인 */
export async function askYes(msg: string, okLabel: string): Promise<boolean> {
  if (inTauri()) return ask(msg, { title: "Archyscape", kind: "info", okLabel, cancelLabel: tr().common.cancel });
  return window.confirm(msg);
}

/** 내보내기(Markdown/JSON)를 파일로 */
export async function exportText(text: string, stem: string, ext: "md" | "json"): Promise<string | null> {
  const name = `${safeFileStem(stem)}.${ext}`;
  if (!inTauri()) {
    download(name, text, ext === "md" ? "text/markdown" : "application/json");
    return name;
  }
  const picked = await save({ filters: [{ name: ext === "md" ? "Markdown" : "JSON", extensions: [ext] }], defaultPath: name });
  if (!picked) return null;
  const target = ensureExt(picked, ext);
  await invoke("write_text_file", { path: target, contents: text });
  return target;
}

/** 이미지 등 내보내기를 파일로 — name 은 제안 파일 이름. 텍스트(SVG)는 그대로, 바이너리(PNG)는 base64 로 Rust 에 넘긴다 */
export type ExportExt = "svg" | "png" | "html" | "md" | "mjs";
const MIME: Record<ExportExt, string> = { svg: "image/svg+xml", png: "image/png", html: "text/html", md: "text/markdown", mjs: "text/javascript" };

export async function exportData(data: string | Uint8Array, name: string, ext: ExportExt): Promise<string | null> {
  const type = MIME[ext];
  if (!inTauri()) {
    downloadBlob(name, new Blob([data as BlobPart], { type }));
    return name;
  }
  const picked = await save({ filters: [{ name: ext.toUpperCase(), extensions: [ext] }], defaultPath: name });
  if (!picked) return null;
  const target = ensureExt(picked, ext);
  if (typeof data === "string") await invoke("write_text_file", { path: target, contents: data });
  else await invoke("write_binary_file", { path: target, dataBase64: toBase64(data) });
  return target;
}

function toBase64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/** 저장하지 않은 변경을 버려도 되는지 */
export async function confirmDiscard(): Promise<boolean> {
  const t = tr();
  const msg = t.doc.discardAsk;
  if (inTauri()) return ask(msg, { title: "Archyscape", kind: "warning", okLabel: t.doc.discard, cancelLabel: t.common.cancel });
  return window.confirm(msg);
}

/** 파일을 마지막으로 고친 시각(ms) — 브라우저는 이 탭에서 연 파일 핸들만(그 밖은 null) */
export async function fileMtime(path: string): Promise<number | null> {
  if (!inTauri()) return webfs.mtime(path);
  try {
    return (await invoke<number | null>("file_mtime", { path })) ?? null;
  } catch {
    return null;
  }
}

export async function initialFile(): Promise<string | null> {
  if (!inTauri()) return null;
  return (await invoke<string | null>("initial_file")) ?? null;
}

function download(name: string, text: string, type: string) {
  downloadBlob(name, new Blob([text], { type }));
}

function downloadBlob(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function pickBrowserFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.oncancel = () => resolve(null);
    input.click();
  });
}
