// 접속 정보 — 요소마다 SSH·RDP·VNC·웹 주소. 전부 순수 함수.
// 비밀번호는 저장하지 않는다(인증은 ssh·mstsc·VNC 뷰어·브라우저가 묻는다).
// 검사 규칙은 Rust(src-tauri/src/launch.rs)와 같다 — 실행 직전에 Rust 가 다시 검사한다.

import { nodeById } from "./query";
import type { ArchyDoc, ArchyNode, Endpoint, EndpointKind } from "./types";

export const ENDPOINT_KINDS: EndpointKind[] = ["ssh", "rdp", "vnc", "web"];
export const DEFAULT_PORT: Record<EndpointKind, number> = { ssh: 22, rdp: 3389, vnc: 5900, web: 443 };
export const KIND_LABEL: Record<EndpointKind, string> = { ssh: "SSH", rdp: "RDP", vnc: "VNC", web: "Web" };

/** 호스트 이름·IPv4·[IPv6] — 영숫자와 . - _ : [ ] % 만, '-' 로 시작하지 않음 */
export const validHost = (h: string) => h.length > 0 && h.length <= 253 && !h.startsWith("-") && /^[A-Za-z0-9.\-_:[\]%]+$/.test(h);
/** SSH 사용자 — 영숫자와 . _ - 만 */
export const validUser = (u: string) => u.length > 0 && u.length <= 64 && !u.startsWith("-") && /^[A-Za-z0-9._-]+$/.test(u);
export const validPort = (p: number) => Number.isInteger(p) && p >= 1 && p <= 65535;

export type EndpointProblem = "noHost" | "host" | "user" | "port" | "kind";

/** 접속을 열 수 없는 까닭(없으면 null) */
export function endpointProblem(e: Endpoint): EndpointProblem | null {
  if (!ENDPOINT_KINDS.includes(e.kind)) return "kind";
  // 비었으면 "적으세요" — "쓸 수 없는 글자"로 알리면 헷갈린다(walkthrough 에서 드러남)
  if (!e.host.trim()) return "noHost";
  if (!validHost(e.host)) return "host";
  if (e.port !== undefined && !validPort(e.port)) return "port";
  if (e.kind === "ssh" && e.user && !validUser(e.user)) return "user";
  return null;
}

export const endpointsOf = (n: Pick<ArchyNode, "endpoints">): Endpoint[] => n.endpoints ?? [];

/** "root@10.0.0.11:22" 처럼 — 기본 포트면 빼고 */
export function endpointTarget(e: Endpoint): string {
  const h = e.host.includes(":") && !e.host.startsWith("[") ? `[${e.host}]` : e.host;
  const port = e.port && e.port !== DEFAULT_PORT[e.kind] ? `:${e.port}` : "";
  return `${e.kind === "ssh" && e.user ? `${e.user}@` : ""}${h}${port}`;
}

/** 웹 관리 화면 주소 — Rust launch.rs 의 "web" 과 같은 규칙(80·8080 = http, 그 밖 https, 기본 포트는 생략) */
export function webUrl(e: Endpoint): string {
  const port = e.port ?? DEFAULT_PORT.web;
  const scheme = port === 80 || port === 8080 ? "http" : "https";
  const h = e.host.includes(":") && !e.host.startsWith("[") ? `[${e.host}]` : e.host;
  const p = (scheme === "https" && port === 443) || (scheme === "http" && port === 80) ? "" : `:${port}`;
  return `${scheme}://${h}${p}/`;
}

export const endpointLabel = (e: Endpoint) => `${KIND_LABEL[e.kind] ?? e.kind} ${endpointTarget(e)}`;

function setEndpoints(doc: ArchyDoc, id: string, f: (l: Endpoint[]) => Endpoint[]): ArchyDoc {
  const n = nodeById(doc, id);
  if (!n) return doc;
  const list = f(endpointsOf(n));
  return {
    ...doc,
    nodes: doc.nodes.map((m) => {
      if (m.id !== id) return m;
      const { endpoints: _e, ...rest } = m;
      return list.length ? { ...rest, endpoints: list } : rest;
    }),
  };
}

/** 새 접속 — 이미 있는 호스트를 이어 쓴다(같은 서버에 SSH 다음 웹 등) */
export function addEndpoint(doc: ArchyDoc, id: string, kind: EndpointKind = "ssh"): ArchyDoc {
  const n = nodeById(doc, id) ?? {};
  // 이미 있는 접속의 호스트, 없으면 속성의 IP(키가 IP 로 시작하고 값이 쓸 수 있는 주소)
  const ip = (n as ArchyNode).attrs?.find((a) => /^ip/i.test(a.key.trim()) && validHost(a.value.trim()))?.value.trim();
  const host = endpointsOf(n)[0]?.host ?? ip ?? "";
  return setEndpoints(doc, id, (l) => [...l, { kind, host }]);
}

export function updateEndpoint(doc: ArchyDoc, id: string, i: number, patch: Partial<Endpoint>): ArchyDoc {
  return setEndpoints(doc, id, (l) =>
    l.map((e, j) => {
      if (j !== i) return e;
      const next: Endpoint = { ...e, ...patch };
      // 빈 값은 저장하지 않는다(기본 포트·사용자 없음)
      if (next.port === undefined || Number.isNaN(next.port)) delete next.port;
      if (!next.user) delete next.user;
      if (next.kind !== "ssh") delete next.user;
      return next;
    }),
  );
}

export const removeEndpoint = (doc: ArchyDoc, id: string, i: number) => setEndpoints(doc, id, (l) => l.filter((_, j) => j !== i));

/** 파일에서 읽은 endpoints 가 올바른 모양인가(값의 안전은 실행할 때 따로 본다) */
export const validEndpoints = (v: unknown): boolean =>
  Array.isArray(v) &&
  v.every(
    (e) =>
      e &&
      typeof e === "object" &&
      typeof e.kind === "string" &&
      typeof e.host === "string" &&
      (e.port === undefined || typeof e.port === "number") &&
      (e.user === undefined || typeof e.user === "string"),
  );
