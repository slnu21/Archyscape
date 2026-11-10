// archyscape CLI — 에이전트가 .archyscape 파일을 직접 고친 뒤 검사·요약·영향 분석을 하는 도구.
// 파일 읽기는 바깥(main.ts)이 넘겨주고 여기는 순수 함수다(테스트 가능). 앱과 같은 core 를 쓴다.

import { tipAttrs } from "../core/attrs";
import { nodeInfo } from "../core/custom";
import { drifts } from "../core/drift";
import { toMarkdown } from "../core/exporter";
import { impactOf } from "../core/impact";
import { layerIndex, newId, nodeById } from "../core/query";
import { rackProblems } from "../core/rack";
import { resolveStep } from "../core/scenario";
import { parseDoc } from "../core/serialize";
import type { ArchyDoc, ArchyNode } from "../core/types";

export interface CliResult {
  code: number;
  out: string;
}

export const USAGE = `archyscape — Archyscape 문서(.archyscape) 도구

사용:
  archyscape validate <파일> [--json]        규칙 검사(오류면 종료 코드 1) + 주의(어긋남·랙 겹침 등)
  archyscape summary <파일> [--impact <id>]   AI 컨텍스트 Markdown
  archyscape impact <파일> <id> [--json]      이 요소가 멈추면 함께 멈추는 요소(레이어별)
  archyscape list <파일> [--layer <id>] [--type <종류>] [--json]
                                             요소 목록: id·종류·레이어·이름·포함·x,y
  archyscape new-id <파일> <접두어> [개수]     겹치지 않는 새 id (예: new-id doc.archyscape vm 2 → vm-3 vm-4)
  archyscape help

문서 형식과 편집 규칙은 AGENT-GUIDE.md 를 보세요.`;

const ok = (out: string): CliResult => ({ code: 0, out });
const fail = (out: string, code = 1): CliResult => ({ code, out });

/** 플래그 값 꺼내기: --name 값 */
function flag(args: string[], name: string): string | undefined {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
}
const has = (args: string[], name: string) => args.includes(`--${name}`);
/** 플래그와 그 값을 뺀 위치 인자 */
function positional(args: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--json") continue;
    if (args[i].startsWith("--")) {
      i++;
      continue;
    }
    out.push(args[i]);
  }
  return out;
}

/** 경고 — 파일은 유효하지만 그림과 모델이 다를 수 있는 것 */
export function warnings(doc: ArchyDoc): string[] {
  const w: string[] = [];
  const name = (id: string) => nodeById(doc, id)?.name ?? id;
  for (const d of drifts(doc)) w.push(`자리 어긋남: ${d.id}(${name(d.id)}) 이(가) ${d.kind} 관계인 ${d.anchor}(${name(d.anchor)}) 위에 있지 않음`);
  for (const n of doc.nodes) {
    if (n.type === "rack")
      for (const p of rackProblems(doc, n.id)) w.push(p.kind === "out" ? `랙 ${n.id}: ${p.id} 가 랙 높이를 벗어남` : `랙 ${n.id}: ${p.id} 와 ${p.with} 의 U 가 겹침`);
    if (n.custom && !(doc.types ?? []).some((t) => t.id === n.custom)) w.push(`${n.id}: 없는 사용자 개체 ${n.custom}(기본 종류로 보임)`);
    if (n.u && nodeById(doc, n.parent)?.type !== "rack") w.push(`${n.id}: 랙 안이 아닌데 U 위치가 있음(무시됨)`);
  }
  for (const s of doc.scenarios)
    s.steps.forEach((st, i) => {
      if (resolveStep(doc, st).kind === "invalid") w.push(`시나리오 ${s.id} ${i + 1}단계: ${st.from} → ${st.to} 를 그릴 수 없음(없는 요소이거나 같은 요소)`);
      for (const b of st.also ?? [])
        if (resolveStep(doc, { ...b, label: "" }).kind === "invalid") w.push(`시나리오 ${s.id} ${i + 1}단계 동시 갈래: ${b.from} → ${b.to} 를 그릴 수 없음(없는 요소이거나 같은 요소)`);
    });
  return w;
}

function load(read: (p: string) => string, file: string | undefined): { doc: ArchyDoc } | { err: CliResult } {
  if (!file) return { err: fail(`파일을 지정하세요\n\n${USAGE}`, 2) };
  let text: string;
  try {
    text = read(file);
  } catch (e) {
    return { err: fail(`파일을 읽을 수 없어요: ${file} (${e instanceof Error ? e.message : String(e)})`, 2) };
  }
  const r = parseDoc(text.replace(/^\uFEFF/, ""));
  if (!r.ok) return { err: fail(`유효하지 않은 문서: ${file}\n${r.errors.map((e) => `- ${e}`).join("\n")}`) };
  return { doc: r.doc };
}

const row = (doc: ArchyDoc, n: ArchyNode) => ({
  id: n.id,
  type: n.type,
  kind: nodeInfo(doc, n).label,
  layer: n.layer,
  layerIndex: layerIndex(doc, n.layer),
  name: n.name,
  parent: n.parent ?? null,
  x: n.x,
  y: n.y,
  attrs: tipAttrs(n),
  endpoints: n.endpoints ?? [],
});

export function runCli(argv: string[], read: (path: string) => string): CliResult {
  const [cmd, ...rest] = argv;
  const pos = positional(rest);
  const json = has(rest, "json");
  if (!cmd || cmd === "help" || cmd === "--help" || cmd === "-h") return ok(USAGE);

  if (cmd === "validate") {
    const file = pos[0];
    if (!file) return fail(`파일을 지정하세요\n\n${USAGE}`, 2);
    let text: string;
    try {
      text = read(file);
    } catch (e) {
      return fail(`파일을 읽을 수 없어요: ${file} (${e instanceof Error ? e.message : String(e)})`, 2);
    }
    const r = parseDoc(text.replace(/^\uFEFF/, ""));
    const errors = r.ok ? [] : r.errors;
    const warns = r.ok ? warnings(r.doc) : [];
    if (json) return { code: errors.length ? 1 : 0, out: JSON.stringify({ ok: !errors.length, errors, warnings: warns }, null, 2) };
    const lines = errors.length ? [`오류 ${errors.length}개 — 앱에서 열리지 않습니다`, ...errors.map((e) => `- ${e}`)] : [`OK — ${file}`];
    if (warns.length) lines.push("", `주의 ${warns.length}개`, ...warns.map((w) => `- ${w}`));
    return { code: errors.length ? 1 : 0, out: lines.join("\n") };
  }

  const loaded = load(read, pos[0]);
  if ("err" in loaded) return loaded.err;
  const doc = loaded.doc;

  if (cmd === "summary") {
    const imp = flag(rest, "impact");
    if (imp && !nodeById(doc, imp)) return fail(`없는 요소: ${imp}`);
    return ok(toMarkdown(doc, { impactOf: imp }));
  }

  if (cmd === "impact") {
    const id = pos[1];
    if (!id || !nodeById(doc, id)) return fail(id ? `없는 요소: ${id}` : "요소 id 를 지정하세요", id ? 1 : 2);
    const set = impactOf(doc, id);
    set.delete(id);
    const byLayer = [...doc.layers].reverse().map((L) => ({ layer: L.id, name: L.name, nodes: doc.nodes.filter((n) => n.layer === L.id && set.has(n.id)).map((n) => ({ id: n.id, name: n.name })) }));
    if (json) return ok(JSON.stringify({ source: id, count: set.size, layers: byLayer.filter((l) => l.nodes.length) }, null, 2));
    const lines = [`${id}(${nodeById(doc, id)!.name}) 가 멈추면 ${set.size}개가 함께 멈춥니다`];
    for (const l of byLayer) if (l.nodes.length) lines.push(`- L${layerIndex(doc, l.layer)} ${l.name}: ${l.nodes.map((n) => `${n.id}(${n.name})`).join(", ")}`);
    return ok(lines.join("\n"));
  }

  if (cmd === "list") {
    const layer = flag(rest, "layer"), type = flag(rest, "type");
    const rows = doc.nodes.filter((n) => (!layer || n.layer === layer) && (!type || n.type === type)).map((n) => row(doc, n));
    if (json) return ok(JSON.stringify(rows, null, 2));
    return ok(["id\t종류\t레이어\t이름\t포함\tx,y", ...rows.map((r) => `${r.id}\t${r.type}\t${r.layer}\t${r.name}\t${r.parent ?? "-"}\t${r.x},${r.y}`)].join("\n"));
  }

  if (cmd === "new-id") {
    const prefix = pos[1];
    const count = Math.max(1, Math.min(100, Number(pos[2] ?? 1) || 1));
    if (!prefix || !/^[A-Za-z][\w-]*$/.test(prefix)) return fail("접두어를 지정하세요(영문으로 시작, 예: vm·svc·l)", 2);
    // 하나씩 받아 가상으로 채워 가며 다음 것을 받는다
    let d = doc;
    const ids: string[] = [];
    for (let i = 0; i < count; i++) {
      const id = newId(d, prefix);
      ids.push(id);
      d = { ...d, scenarios: [...d.scenarios, { id, name: "", steps: [] }] };
    }
    return ok(json ? JSON.stringify(ids) : ids.join("\n"));
  }

  return fail(`모르는 명령: ${cmd}\n\n${USAGE}`, 2);
}
