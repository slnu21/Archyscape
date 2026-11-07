import { describe, expect, it } from "vitest";
import { applyImport, columnRole, parseCsv, parseEndpoint, planImport, resolveType } from "./csvImport";
import { findNodes } from "./find";
import { box, isGroup, type Box } from "./geometry";
import { nodeById } from "./query";
import { sampleDoc } from "./sample";
import type { ArchyDoc } from "./types";

const within = (a: Box, b: Box) => a.x0 >= b.x0 && a.y0 >= b.y0 && a.x1 <= b.x1 && a.y1 <= b.y1;
const overlap = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
const emptyDoc = (): ArchyDoc => ({ schema: "archyscape/0.1", title: "새 문서", layers: [{ id: "L0", name: "건물·공간", kind: "site" }], nodes: [], edges: [], links: [], scenarios: [] });
const byName = (d: ArchyDoc, name: string) => d.nodes.find((n) => n.name === name)!;

describe("CSV 읽기", () => {
  it("따옴표·칸 속 쉼표·줄바꿈·BOM·CRLF·빈 줄", () => {
    const t = '﻿name,설명\r\n"a, b","첫 줄\n둘째 ""줄"""\r\n\r\nc,\r\n';
    expect(parseCsv(t)).toEqual([
      ["name", "설명"],
      ["a, b", '첫 줄\n둘째 "줄"'],
      ["c", ""],
    ]);
  });
  it("탭·세미콜론 구분 자동", () => {
    expect(parseCsv("name\ttype\nweb-01\tvm")).toEqual([["name", "type"], ["web-01", "vm"]]);
    expect(parseCsv("name;IP\nweb;10.0.0.1")).toEqual([["name", "IP"], ["web", "10.0.0.1"]]);
  });
  it("열 이름 알아보기(한국어·영어), 모르는 열은 속성", () => {
    expect(["이름", "Type", "레이어", "랙", "올려놓을 곳", "설명", "SSH", "url", "IP"].map(columnRole)).toEqual(["name", "type", "layer", "parent", "on", "sub", "ssh", "web", "attr"]);
  });
  it("종류 — 키·한국어·영어 이름", () => {
    expect(["server", "가상 머신", "Virtual machine", "랙", "없는거"].map(resolveType)).toEqual(["server", "vm", "vm", "rack", null]);
  });
  it("접속 칸", () => {
    expect(parseEndpoint("ssh", "root@10.0.0.11:2222")).toEqual({ kind: "ssh", host: "10.0.0.11", port: 2222, user: "root" });
    expect(parseEndpoint("rdp", "[fe80::1]:3390")).toEqual({ kind: "rdp", host: "fe80::1", port: 3390 });
    expect(parseEndpoint("web", "https://idrac.local:8443/ui/login")).toEqual({ kind: "web", host: "idrac.local", port: 8443 });
    expect(parseEndpoint("ssh", "a;calc")).toBeNull();
  });
});

const CSV = `이름,종류,레이어,소속,올려놓을 곳,IP,OS,SSH
Rack B,랙,,,,,,
esx-11,서버,,Rack B,,10.1.0.11,ESXi 8,root@10.1.0.11
esx-12,서버,,Rack B,,10.1.0.12,ESXi 8,
esx-13,서버,,Rack B,,10.1.0.13,ESXi 8,
vm-a,가상 머신,,,esx-11,10.1.1.1,Rocky 9,
vm-b,가상 머신,,,esx-11,10.1.1.2,Rocky 9,
vm-c,가상 머신,,,esx-11,10.1.1.3,Rocky 9,
pay-api,,,,vm-a,,,
,서버,,,,,,
esx-11,서버,,,,,,
bad,토스터,,,,,,
lost,서버,,없는 랙,,,,`;

describe("가져오기 계획", () => {
  it("행마다 추가·건너뜀과 이유, 레이어 추론, 새 레이어", () => {
    const p = planImport(emptyDoc(), parseCsv(CSV));
    expect([p.added, p.updated, p.skipped]).toEqual([9, 0, 3]);
    const r = (name: string) => p.rows.find((x) => x.name === name)!;
    expect(r("Rack B").layer).toBe("new:infra");
    expect(r("vm-a").layer).toBe("new:virtual"); // 올려놓을 곳의 바로 위
    expect(r("pay-api")).toMatchObject({ layer: "new:service", type: "service", on: "vm-a" });
    expect(r("esx-11").attrs).toEqual([{ key: "IP", value: "10.1.0.11" }, { key: "OS", value: "ESXi 8" }]);
    expect(r("esx-11").endpoints).toEqual([{ kind: "ssh", host: "10.1.0.11", user: "root" }]);
    expect(p.rows.find((x) => x.line === 10)!.issues).toEqual(["noName"]);
    expect(p.rows.find((x) => x.line === 11)!.issues).toEqual(["dupInFile"]);
    expect(r("bad").issues).toEqual(["badType"]);
    expect(r("lost")).toMatchObject({ action: "add", issues: ["noParent"] });
    expect(p.newLayers).toEqual(["infra", "virtual", "service"]);
  });
  it("문서에 같은 이름이 있으면 갱신", () => {
    const p = planImport(sampleDoc(), parseCsv("name,IP\nESXi host-01,10.0.0.11\n코어 스위치,10.0.0.1"));
    expect(p.rows.map((r) => [r.action, r.existing])).toEqual([
      ["update", "host-01"],
      ["update", "sw-core"],
    ]);
  });
});

describe("가져오기 넣기", () => {
  it("빈 문서 — 레이어를 만들고, 랙 안 격자, VM 은 호스트 위 격자(호스트가 커짐), 서비스는 VM 위", () => {
    const d = emptyDoc();
    const { doc: n, ids } = applyImport(d, planImport(d, parseCsv(CSV)));
    expect(ids).toHaveLength(9);
    expect(n.layers.map((L) => L.kind)).toEqual(["site", "infra", "virtual", "service"]);
    const rack = byName(n, "Rack B");
    expect(isGroup(rack)).toBe(true);
    const hosts = ["esx-11", "esx-12", "esx-13", "lost"].map((x) => byName(n, x));
    for (const h of hosts.slice(0, 3)) {
      expect(h.parent).toBe(rack.id);
      expect(within(box(h), box(rack))).toBe(true);
    }
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) expect(overlap(box(hosts[i]), box(hosts[j]))).toBe(false);
    const esx = byName(n, "esx-11");
    expect(esx.w).toBeGreaterThan(150);
    for (const v of ["vm-a", "vm-b", "vm-c"]) {
      const vm = byName(n, v);
      expect(within(box(vm), box(esx))).toBe(true);
      expect(n.links.some((l) => l.from === vm.id && l.to === esx.id && l.kind === "runs-on")).toBe(true);
    }
    const api = byName(n, "pay-api");
    expect(within(box(api), box(byName(n, "vm-a")))).toBe(true);
    expect(esx.endpoints).toEqual([{ kind: "ssh", host: "10.1.0.11", user: "root" }]);
    // 찾기로 IP 를 찾는다
    expect(findNodes(n, "10.1.1.2")[0]).toMatchObject({ name: "vm-b", via: "IP: 10.1.1.2" });
  });
  it("기존 그림 오른쪽 빈 곳에 놓고, 같은 이름은 속성만 합친다", () => {
    const d = sampleDoc();
    const maxX = Math.max(...d.nodes.map((m) => box(m).x1));
    const { doc: n, ids, updated } = applyImport(d, planImport(d, parseCsv("이름,종류,IP,담당\nedge-02,라우터,10.0.0.2,\nESXi host-01,,10.0.0.11,홍길동")));
    expect(box(nodeById(n, ids[0])!).x0).toBeGreaterThan(maxX);
    expect(updated).toEqual(["host-01"]);
    expect(nodeById(n, "host-01")!.attrs).toEqual([{ key: "IP", value: "10.0.0.11" }, { key: "담당", value: "홍길동" }]);
    expect(nodeById(n, "host-01")!.x).toBe(nodeById(d, "host-01")!.x);
    expect(n.layers).toHaveLength(d.layers.length);
  });
});

describe("찾기", () => {
  it("이름 > 설명·ID > 속성, 낱말 모두", () => {
    const d = sampleDoc();
    expect(findNodes(d, "host")[0].id).toMatch(/^host-0/);
    expect(findNodes(d, "esxi 01").map((h) => h.id)).toEqual(["host-01"]);
    expect(findNodes(d, "")).toEqual([]);
    expect(findNodes(d, "없는말")).toEqual([]);
  });
});
