// 다른 저장 파일 연결(ArchyNode.ref) — 경로 계산. ADR 0003.
// 문서에는 그 문서 폴더 기준 상대 경로를 `/` 로 적는다(폴더째 옮기거나 git 으로 받아도 산다). 드라이브가 다르면 절대 경로.

import { baseName, DOC_EXT } from "./filename";

interface Parsed {
  /** "C:" · "\\\\서버\\공유" · "/"(유닉스) · ""(상대) */
  root: string;
  segs: string[];
  /** 대소문자를 가리지 않는 경로(Windows) */
  fold: boolean;
}

function parse(p: string): Parsed {
  const drive = /^([a-zA-Z]:)[\\/]?/.exec(p);
  if (drive) return { root: drive[1].toUpperCase(), segs: split(p.slice(drive[0].length)), fold: true };
  const unc = /^[\\/]{2}([^\\/]+)[\\/]+([^\\/]+)[\\/]?/.exec(p);
  if (unc) return { root: `\\\\${unc[1]}\\${unc[2]}`, segs: split(p.slice(unc[0].length)), fold: true };
  if (p.startsWith("/")) return { root: "/", segs: split(p), fold: false };
  return { root: "", segs: split(p), fold: false };
}

const split = (p: string) => p.split(/[\\/]+/).filter((s) => s && s !== ".");

/** 절대 경로인가 — 드라이브·UNC·유닉스 */
export const isAbsPath = (p: string) => parse(p).root !== "";

/** "." · ".." 정리(뿌리 위로는 못 올라간다) */
function normalize(segs: string[]): string[] {
  const out: string[] = [];
  for (const s of segs) {
    if (s === "..") out.pop();
    else out.push(s);
  }
  return out;
}

function join(root: string, segs: string[], sep: string): string {
  if (root === "/") return "/" + segs.join("/");
  return `${root}${sep}${segs.join(sep)}`;
}

/** 이 문서(fromFile)에서 target 파일을 가리키는 ref — 같은 드라이브면 상대 경로(`/`), 아니면 target 그대로 */
export function relRef(fromFile: string, target: string): string {
  const a = parse(fromFile), b = parse(target);
  const same = (x: string, y: string) => (a.fold ? x.toLowerCase() === y.toLowerCase() : x === y);
  if (!a.root || !b.root || !same(a.root, b.root)) return target;
  const dir = normalize(a.segs).slice(0, -1);
  const to = normalize(b.segs);
  let i = 0;
  while (i < dir.length && i < to.length - 1 && same(dir[i], to[i])) i++;
  return [...dir.slice(i).map(() => ".."), ...to.slice(i)].join("/");
}

/** ref → 열 수 있는 경로. 상대면 이 문서 폴더에서 찾는다(구분자는 이 문서 경로를 따른다) */
export function resolveRef(fromFile: string, ref: string): string {
  if (isAbsPath(ref)) return ref;
  const a = parse(fromFile);
  const sep = fromFile.includes("\\") ? "\\" : "/";
  return join(a.root, normalize([...a.segs.slice(0, -1), ...split(ref)]), sep);
}

/** 두 경로가 같은 파일인가(Windows 는 대소문자·구분자 무시) */
export function samePath(x: string, y: string): boolean {
  const a = parse(x), b = parse(y);
  const f = (p: Parsed) => join(p.root, normalize(p.segs), "/");
  return a.fold || b.fold ? f(a).toLowerCase() === f(b).toLowerCase() : f(a) === f(b);
}

/** 문서에 적어도 되는 값인가 — 글자, 비어 있지 않음, 제어 문자 없음 */
export function validRef(v: unknown): v is string {
  // eslint-disable-next-line no-control-regex
  return typeof v === "string" && v.trim() !== "" && v.length <= 1024 && !/[\u0000-\u001f]/.test(v);
}

/** 화면에 보일 이름 — 파일 이름에서 확장자를 뺀 것 */
export function refName(ref: string): string {
  const b = baseName(ref);
  return b.toLowerCase().endsWith(`.${DOC_EXT}`) ? b.slice(0, -DOC_EXT.length - 1) : b;
}
