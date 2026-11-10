import { EDGE_KINDS, LAYER_KINDS, LINK_KINDS, typeInfo } from "./catalog";
import { attrText, tipAttrs } from "./attrs";
import { customTypeById } from "./custom";
import { endpointLabel, endpointsOf } from "./endpoints";
import { drifts } from "./drift";
import { impactOf } from "./impact";
import { rackUnits, uLabel } from "./rack";
import { edgesOfLayer, nodeById, nodesOfLayer } from "./query";
import type { ArchyDoc } from "./types";
import type { Bundle } from "./bundle";
import { crossImpact } from "./crossImpact";

/**
 * AI 에이전트 프롬프트에 그대로 붙이는 Markdown 컨텍스트.
 * 원본 JSON 과 같은 id 체계를 쓰므로 에이전트가 id 로 되짚어 편집을 제안할 수 있다.
 */
export function toMarkdown(doc: ArchyDoc, opts: { impactOf?: string } = {}): string {
  const name = (id: string) => nodeById(doc, id)?.name ?? id;
  const out: string[] = [];
  out.push(`# ${doc.title} — Archyscape 아키텍처 컨텍스트`, "");
  out.push(
    "> 레이어는 아래(L0·물리)에서 위(서비스)로 쌓인다. 레이어 간 관계는 위 요소(from)가 아래 요소(to)에 의존함을 뜻한다.",
    `> 원본 모델: ${doc.schema} JSON (같은 id 체계)`,
    "",
  );
  doc.layers.forEach((L, i) => {
    out.push(`## L${i} · ${L.name} (${LAYER_KINDS[L.kind] ?? L.kind})`);
    const nodes = nodesOfLayer(doc, L.id);
    if (!nodes.length) out.push("- (비어 있음)");
    for (const n of nodes) {
      const extra = [n.sub, n.parent ? `포함: ${name(n.parent)}` : "", n.u ? uLabel(n.u) : "", n.type === "rack" ? `${rackUnits(n)}U` : ""].filter(Boolean).join(" · ");
      // 사용자 개체는 이름과 동작 기준(기본 종류)을 함께 — 에이전트가 성격을 짐작할 수 있게
      const c = customTypeById(doc, n.custom);
      const kind = c ? `${c.label} (사용자 개체 · ${typeInfo(n.type).label} 기준)` : typeInfo(n.type).label;
      out.push(`- **${n.name}** \`${n.id}\` — ${kind}${extra ? ` · ${extra}` : ""}`);
      const at = tipAttrs(n);
      if (at.length) out.push(`  - 속성: ${at.map(attrText).join(" · ")}`);
      const ep = endpointsOf(n);
      if (ep.length) out.push(`  - 접속: ${ep.map(endpointLabel).join(" · ")}`);
      if (n.ref) out.push(`  - 상세 파일: \`${n.ref}\` (이 문서 폴더 기준 — 그 파일에 자세한 구성)`);
    }
    const es = edgesOfLayer(doc, L.id);
    if (es.length) {
      out.push(`- 연결: ${es.map((e) => `\`${e.from}\` →(${EDGE_KINDS[e.kind] ?? e.kind}) \`${e.to}\``).join(", ")}`);
    }
    out.push("");
  });
  out.push("## 레이어 간 관계");
  if (!doc.links.length) out.push("- (없음)");
  for (const l of doc.links) {
    out.push(`- \`${l.from}\` **${l.kind}** \`${l.to}\` — ${name(l.from)} → ${name(l.to)} (${LINK_KINDS[l.kind] ?? l.kind})`);
  }
  out.push("");
  const dr = drifts(doc);
  if (dr.length) {
    out.push("## 주의: 자리 어긋남", "> 관계는 있는데 그림에서 아래 요소 위에 놓이지 않은 요소 — 그림과 모델이 다를 수 있다.");
    for (const d of dr) out.push(`- \`${d.id}\` ${name(d.id)} — ${d.kind} \`${d.anchor}\` ${name(d.anchor)} 위에 있지 않음`);
    out.push("");
  }
  for (const s of doc.scenarios) {
    out.push(`## 시나리오: ${s.name}`);
    s.steps.forEach((st, i) => {
      out.push(`${i + 1}. ${name(st.from)} → ${name(st.to)} : ${st.label}`);
      // 동시 갈래(병렬) — 같은 단계에서 함께 일어난다
      for (const b of st.also ?? []) out.push(`   - 동시에: ${name(b.from)} → ${name(b.to)}`);
    });
    out.push("");
  }
  if (opts.impactOf && nodeById(doc, opts.impactOf)) {
    const set = impactOf(doc, opts.impactOf);
    set.delete(opts.impactOf);
    out.push(`## 영향 분석: ${name(opts.impactOf)}`, `- 함께 멈추는 요소(${set.size}): ${[...set].map(name).join(", ")}`, "");
  }
  return out.join("\n");
}

export const toJson = (doc: ArchyDoc) => JSON.stringify(doc, null, 2);

/**
 * 상세 파일까지 Markdown 하나로 — 맨 위 문서 다음에 파일마다 절(제목은 한 단계 내림).
 * id 는 파일마다 따로라 같은 id 가 다른 파일에 또 있을 수 있다.
 */
export function toMarkdownBundle(b: Bundle, opts: { impactOf?: string } = {}): string {
  const [root, ...rest] = b.files;
  let head = toMarkdown(root.doc, opts);
  // 영향 분석은 상세 파일까지(ADR 0004) — 이 파일 영향 분석 절 끝에 한 줄
  if (opts.impactOf && nodeById(root.doc, opts.impactOf)) {
    const cross = crossImpact(b, root.key, impactOf(root.doc, opts.impactOf));
    if (cross.length) head = `${head.trimEnd()}\n- 상세 파일까지: ${cross.map((c) => `\`${c.key}\` ${c.title}(요소 ${c.count}개 전체)`).join(" · ")}\n`;
  }
  const out = [head];
  if (rest.length || b.missing.length) out.push("---", "", `> 아래는 ↗ 로 연결한 다른 파일 ${rest.length}개. id 는 파일마다 따로다(경로는 \`${root.key}\` 폴더 기준).`, "");
  for (const f of rest) {
    const from = b.files.find((x) => x.key === f.via?.file);
    const node = from ? nodeById(from.doc, f.via!.node) : undefined;
    out.push(`# 상세 파일 \`${f.key}\` — ${f.doc.title}`);
    if (f.via) out.push(`> \`${f.via.file}\` 의 **${node?.name ?? f.via.node}**(\`${f.via.node}\`)에서 연결`);
    out.push("", toMarkdown(f.doc).replace(/^#/gm, "##"));
  }
  if (b.missing.length) {
    out.push("## 열 수 없던 상세 파일");
    for (const m of b.missing) out.push(`- \`${m.file}\` 의 \`${m.node}\` → \`${m.ref}\` — ${m.error}`);
    out.push("");
  }
  if (b.truncated) out.push(`> 상세 파일이 많아 ${b.files.length}개까지만 넣었다.`, "");
  return out.join("\n");
}
