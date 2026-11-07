// 연결 파일 묶기(내보내기) — 이 문서에서 ↗(ref)로 이어진 파일들을 차례로 모은다. ADR 0003 의 3단계 중 내보내기.
// 파일 읽기는 밖에서 넣어 준다(앱은 Rust, 시험은 가짜) — 순서·순환·없는 파일 처리만 여기서.

import { relRef, resolveRef, samePath } from "./ref";
import type { ArchyDoc } from "./types";

export interface LinkedFile {
  /** 맨 위 문서 폴더 기준 경로(`/`) — 맨 위 문서는 자기 파일 이름 */
  key: string;
  path: string;
  doc: ArchyDoc;
  /** 어느 파일의 어느 요소에서 왔나(맨 위 문서는 null) */
  via: { file: string; node: string } | null;
}

export interface Bundle {
  /** 맨 위 문서가 먼저, 나머지는 찾은 순서(가까운 것부터) */
  files: LinkedFile[];
  /** 파일마다 요소 id → 연결된 파일 key(뷰어의 ↗) */
  links: Record<string, Record<string, string>>;
  missing: { file: string; node: string; ref: string; error: string }[];
  /** 파일이 너무 많아 멈췄다 */
  truncated: boolean;
}

export const MAX_LINKED = 40;

export async function collectLinked(root: ArchyDoc, rootPath: string, read: (path: string) => Promise<ArchyDoc>, max = MAX_LINKED): Promise<Bundle> {
  const keyOf = (p: string) => relRef(rootPath, p);
  const files: LinkedFile[] = [{ key: keyOf(rootPath), path: rootPath, doc: root, via: null }];
  const out: Bundle = { files, links: {}, missing: [], truncated: false };
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    for (const n of f.doc.nodes) {
      if (!n.ref) continue;
      const path = resolveRef(f.path, n.ref);
      let hit = files.find((x) => samePath(x.path, path));
      if (!hit) {
        if (files.length >= max) {
          out.truncated = true;
          continue;
        }
        try {
          hit = { key: keyOf(path), path, doc: await read(path), via: { file: f.key, node: n.id } };
          files.push(hit);
        } catch (e) {
          out.missing.push({ file: f.key, node: n.id, ref: n.ref, error: e instanceof Error ? e.message : String(e) });
          continue;
        }
      }
      (out.links[f.key] ??= {})[n.id] = hit.key;
    }
  }
  return out;
}

/** 묶음 안 모든 문서에 같은 변환(IP 숨기기 등) */
export const mapBundle = (b: Bundle, fn: (d: ArchyDoc) => ArchyDoc): Bundle => ({ ...b, files: b.files.map((f) => ({ ...f, doc: fn(f.doc) })) });
