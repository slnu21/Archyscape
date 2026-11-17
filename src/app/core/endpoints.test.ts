import { describe, expect, it } from "vitest";
import { runCli } from "../cli/commands";
import { addAttr } from "./attrs";
import { addEndpoint, endpointLabel, endpointProblem, endpointTarget, removeEndpoint, updateEndpoint, validEndpoints, validHost, validUser, webUrl } from "./endpoints";
import { toMarkdown } from "./exporter";
import { parsePrefs, serializePrefs } from "./prefs";
import { nodeById } from "./query";
import { isIpKey, MASK, maskIps, redactDoc } from "./redact";
import { sampleDoc } from "./sample";
import { parseDoc, serializeDoc } from "./serialize";
import type { ArchyDoc } from "./types";

const withEps = (): ArchyDoc => {
  let d = addEndpoint(sampleDoc(), "host-01", "ssh");
  d = updateEndpoint(d, "host-01", 0, { host: "10.0.0.11", user: "root" });
  d = addEndpoint(d, "host-01", "web"); // 같은 호스트를 이어 쓴다
  d = updateEndpoint(d, "host-01", 1, { port: 8443 });
  return d;
};

describe("검사 — Rust(launch.rs)와 같은 규칙", () => {
  it("호스트", () => {
    for (const ok of ["10.0.0.11", "db-01.corp.local", "[fe80::1%eth0]", "fe80::1", "srv_2"]) expect(validHost(ok), ok).toBe(true);
    for (const bad of ["", "-oProxyCommand=calc", "a b", "a;calc", "a&b", "a|b", 'a"b', "a'b", "a/b", "a\\b", "$(x)", "a\nb", "호스트"]) expect(validHost(bad), bad).toBe(false);
  });
  it("사용자·문제 알림", () => {
    expect(validUser("svc.backup_1")).toBe(true);
    for (const bad of ["-l", "a b", "a@b", "domain\\user"]) expect(validUser(bad), bad).toBe(false);
    expect(endpointProblem({ kind: "ssh", host: "h", user: "-oX" })).toBe("user");
    expect(endpointProblem({ kind: "ssh", host: "h", port: 0 })).toBe("port");
    expect(endpointProblem({ kind: "ssh", host: "" })).toBe("noHost");
    expect(endpointProblem({ kind: "ssh", host: "  " })).toBe("noHost");
    expect(endpointProblem({ kind: "ssh", host: "a b" })).toBe("host");
    expect(endpointProblem({ kind: "telnet" as "ssh", host: "h" })).toBe("kind");
    expect(endpointProblem({ kind: "rdp", host: "ts01", user: "-x" })).toBeNull(); // RDP 는 사용자를 쓰지 않는다
  });
});

describe("명령·표시", () => {
  it("추가·고치기 — 빈 값과 SSH 아닌 사용자는 저장하지 않는다", () => {
    const d = withEps();
    expect(nodeById(d, "host-01")!.endpoints).toEqual([
      { kind: "ssh", host: "10.0.0.11", user: "root" },
      { kind: "web", host: "10.0.0.11", port: 8443 },
    ]);
    const r = updateEndpoint(d, "host-01", 0, { kind: "rdp" });
    expect(nodeById(r, "host-01")!.endpoints![0]).toEqual({ kind: "rdp", host: "10.0.0.11" });
    const p = updateEndpoint(d, "host-01", 1, { port: undefined });
    expect("port" in nodeById(p, "host-01")!.endpoints![1]).toBe(false);
    const gone = removeEndpoint(removeEndpoint(d, "host-01", 0), "host-01", 0);
    expect("endpoints" in nodeById(gone, "host-01")!).toBe(false);
  });
  it("이름 — 기본 포트는 빼고, IPv6 는 괄호", () => {
    expect(endpointLabel({ kind: "ssh", host: "10.0.0.11", user: "root" })).toBe("SSH root@10.0.0.11");
    expect(endpointTarget({ kind: "ssh", host: "h", port: 2222 })).toBe("h:2222");
    expect(endpointTarget({ kind: "rdp", host: "fe80::1", port: 3390 })).toBe("[fe80::1]:3390");
    expect(endpointLabel({ kind: "web", host: "idrac", port: 443 })).toBe("Web idrac");
  });
  it("파일·Markdown·CLI", () => {
    const d = withEps();
    const r = parseDoc(serializeDoc(d));
    expect(r.ok).toBe(true);
    const bad = parseDoc(JSON.stringify({ ...d, nodes: d.nodes.map((n) => (n.id === "fw" ? { ...n, endpoints: [{ kind: "ssh", host: 1 }] } : n)) }));
    expect(bad.ok).toBe(false);
    expect(validEndpoints([{ kind: "ssh", host: "h", port: "22" }])).toBe(false);
    expect(toMarkdown(d)).toContain("  - 접속: SSH root@10.0.0.11 · Web 10.0.0.11:8443");
    const rows = JSON.parse(runCli(["list", "a", "--json"], () => serializeDoc(d)).out);
    expect(rows.find((x: { id: string }) => x.id === "host-01").endpoints).toHaveLength(2);
  });
  it("설정 — VNC 뷰어·IP 숨기기", () => {
    expect(parsePrefs(serializePrefs({ vncViewer: "C:\\vnc\\vncviewer.exe", hideIp: true }))).toEqual({ vncViewer: "C:\\vnc\\vncviewer.exe", hideIp: true });
    expect(parsePrefs('{"vncViewer":3,"hideIp":"y"}')).toEqual({});
  });
});

describe("IP 숨기기", () => {
  it("글자 속 IPv4·IPv6 를 가린다 — 시각·버전·코드는 그대로", () => {
    expect(maskIps("관리 10.0.0.11 / 망 192.168.0.0/24 · 10.1.1.1:8443")).toBe(`관리 ${MASK} / 망 ${MASK} · ${MASK}`);
    expect(maskIps("v6 fe80::1%eth0, 2001:db8:0:0:0:0:0:1, ::1")).toBe(`v6 ${MASK}, ${MASK}, ${MASK}`);
    expect(maskIps("백업 02:30 · 10:20:30 · PostgreSQL 15.4 · std::vector · L3 · 10G")).toBe("백업 02:30 · 10:20:30 · PostgreSQL 15.4 · std::vector · L3 · 10G");
    expect(maskIps("999.1.1.1")).toBe("999.1.1.1");
  });
  it("문서 — 접속 정보를 빼고, IP 류 속성은 통째로, 나머지 글자 속 IP 는 가린다", () => {
    let d = withEps();
    d = addAttr(d, "host-01", { key: "IP", value: "db-host.corp", pin: true });
    d = addAttr(d, "host-01", { key: "메모", value: "게이트웨이 10.0.0.1" });
    d = { ...d, nodes: d.nodes.map((n) => (n.id === "fw" ? { ...n, sub: "UTM 203.0.113.5" } : n)), edges: d.edges.map((e) => (e.id === "e1" ? { ...e, label: "10.0.10.0/24" } : e)) };
    const r = redactDoc(d);
    const h = nodeById(r, "host-01")!;
    expect("endpoints" in h).toBe(false);
    expect(h.attrs).toEqual([
      { key: "IP", value: MASK, pin: true },
      { key: "메모", value: `게이트웨이 ${MASK}` },
    ]);
    expect(nodeById(r, "fw")!.sub).toBe(`UTM ${MASK}`);
    expect(r.edges.find((e) => e.id === "e1")!.label).toBe(MASK);
    expect(JSON.stringify(r)).not.toMatch(/10\.0\.0\.11|203\.0\.113/);
    // 원본은 그대로(순수 함수)
    expect(nodeById(d, "host-01")!.endpoints).toHaveLength(2);
    expect(isIpKey(" ip ")).toBe(true);
    expect(isIpKey("OS")).toBe(false);
  });
});

describe("접속 추가 — 속성의 IP 로 호스트를 미리 채운다", () => {
  it("IP 속성이 있으면 그 값, 쓸 수 없는 값이면 빈 칸", () => {
    const base = sampleDoc();
    const withIp = { ...base, nodes: base.nodes.map((n) => (n.id === "ups-1" ? { ...n, attrs: [{ key: "OS", value: "x" }, { key: "IP 주소", value: " 10.0.0.9 " }] } : n)) };
    expect(addEndpoint(withIp, "ups-1").nodes.find((n) => n.id === "ups-1")!.endpoints).toEqual([{ kind: "ssh", host: "10.0.0.9" }]);
    const bad = { ...base, nodes: base.nodes.map((n) => (n.id === "ups-1" ? { ...n, attrs: [{ key: "ip", value: "모름" }] } : n)) };
    expect(addEndpoint(bad, "ups-1").nodes.find((n) => n.id === "ups-1")!.endpoints).toEqual([{ kind: "ssh", host: "" }]);
  });
});

describe("웹 관리 화면 주소(웹판 새 탭) — Rust launch.rs 와 같은 규칙", () => {
  it("기본 https, 80·8080 은 http, 기본 포트 생략, IPv6 대괄호", () => {
    expect(webUrl({ kind: "web", host: "idrac-01" })).toBe("https://idrac-01/");
    expect(webUrl({ kind: "web", host: "10.0.0.1", port: 80 })).toBe("http://10.0.0.1/");
    expect(webUrl({ kind: "web", host: "10.0.0.1", port: 8080 })).toBe("http://10.0.0.1:8080/");
    expect(webUrl({ kind: "web", host: "10.0.0.1", port: 8443 })).toBe("https://10.0.0.1:8443/");
    expect(webUrl({ kind: "web", host: "fe80::1" })).toBe("https://[fe80::1]/");
  });
});
