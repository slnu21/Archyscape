// 상세 파일을 넘나드는 영향 분석·찾기 — ADR 0004. 순수 함수(묶음은 core/bundle 이 모은다).
// 규칙: 영향 받은 요소에 상세 파일이 걸려 있으면 그 상세 파일 전체가 영향을 받는다(아래로 끝까지, 시작 파일은 빼고).

import type { Bundle } from "./bundle";
import { findNodes, type FindHit } from "./find";

export interface CrossHit {
  key: string;
  path: string;
  title: string;
  /** 그 파일의 요소 수(전체가 영향) */
  count: number;
  /** 어느 파일의 어느 요소를 거쳐 왔나 */
  via: { file: string; node: string };
}

export function crossImpact(b: Bundle, from: string, affected: Set<string>): CrossHit[] {
  const out: CrossHit[] = [];
  const seen = new Set([from]);
  const queue: { file: string; nodes: Iterable<string> }[] = [{ file: from, nodes: affected }];
  while (queue.length) {
    const { file, nodes } = queue.shift()!;
    const links = b.links[file] ?? {};
    for (const id of nodes) {
      const key = links[id];
      if (!key || seen.has(key)) continue;
      const f = b.files.find((x) => x.key === key);
      if (!f) continue;
      seen.add(key);
      out.push({ key, path: f.path, title: f.doc.title, count: f.doc.nodes.length, via: { file, node: id } });
      queue.push({ file: key, nodes: f.doc.nodes.map((n) => n.id) });
    }
  }
  return out;
}

export interface FileHit extends FindHit {
  file: string;
  path: string;
}

/** 상세 파일들에서 찾기 — 지금 파일(첫 파일)은 빼고, 파일 순서대로 각 limit 개까지 */
export function findInBundle(b: Bundle, query: string, limit = 8): FileHit[] {
  return b.files.slice(1).flatMap((f) => findNodes(f.doc, query, limit).map((h) => ({ ...h, file: f.key, path: f.path })));
}
