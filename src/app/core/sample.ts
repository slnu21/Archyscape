import { getLang, tr } from "../i18n";
import { SCHEMA, type ArchyDoc, type LinkKind } from "./types";

/** 예제 문서 — 본사 온프레미스 인프라(아래→위: 건물·장비·가상화·서비스). 목업과 같은 내용. 화면 언어가 영어면 이름도 영어로. */
export function sampleDoc(): ArchyDoc {
  const doc = sampleKo();
  return getLang() === "en" ? toEnglish(doc) : doc;
}

function sampleKo(): ArchyDoc {
  const link = (i: number, from: string, to: string, kind: LinkKind) => ({ id: `l-${i}`, from, to, kind });
  return {
    schema: SCHEMA,
    title: "본사 IT 인프라",
    layers: [
      { id: "L0", name: "건물·공간", kind: "site" },
      { id: "L1", name: "인프라 장비", kind: "infra" },
      { id: "L2", name: "가상화", kind: "virtual" },
      { id: "L3", name: "서비스·사용자", kind: "service" },
    ],
    nodes: [
      { id: "bldg", layer: "L0", type: "zoneDashed", name: "본사 건물", x: 20, y: 24, w: 1140, h: 612 },
      { id: "z-office", layer: "L0", type: "zoneDashed", name: "사무동 3F", x: 50, y: 80, w: 270, h: 520, parent: "bldg" },
      { id: "z-dc", layer: "L0", type: "zone", name: "전산실 A", x: 380, y: 80, w: 540, h: 520, parent: "bldg" },
      { id: "z-ups", layer: "L0", type: "zone", name: "전기실", x: 950, y: 400, w: 190, h: 200, parent: "bldg" },

      { id: "ws-01", layer: "L1", type: "workstation", name: "개발 PC-07", sub: "Windows 11", x: 180, y: 300 },
      { id: "sw-acc", layer: "L1", type: "switch", name: "액세스 스위치", sub: "3F · 48포트", x: 180, y: 470 },
      { id: "rtr", layer: "L1", type: "router", name: "엣지 라우터", sub: "ISP 회선", x: 500, y: 150 },
      { id: "fw", layer: "L1", type: "firewall", name: "방화벽", sub: "UTM", x: 760, y: 150 },
      { id: "sw-core", layer: "L1", type: "switch", name: "코어 스위치", sub: "L3 · 10G", x: 640, y: 290 },
      { id: "rack-a", layer: "L1", type: "rack", name: "Rack A · 42U", x: 430, y: 370, w: 420, h: 220 },
      { id: "host-01", layer: "L1", type: "server", name: "ESXi host-01", sub: "2U · 256GB", x: 530, y: 435, parent: "rack-a" },
      { id: "host-02", layer: "L1", type: "server", name: "ESXi host-02", sub: "2U · 256GB", x: 750, y: 435, parent: "rack-a" },
      { id: "stor-01", layer: "L1", type: "storage", name: "SAN 스토리지", sub: "40TB", x: 640, y: 535, parent: "rack-a" },
      { id: "ups-1", layer: "L1", type: "ups", name: "UPS-1", sub: "10kVA", x: 1045, y: 500 },

      { id: "cl", layer: "L2", type: "cluster", name: "vSphere 클러스터", x: 430, y: 370, w: 420, h: 220 },
      { id: "vsw", layer: "L2", type: "vswitch", name: "vSwitch0", sub: "VLAN 10·20", x: 640, y: 290 },
      { id: "vm-web", layer: "L2", type: "vm", name: "VM web-01", sub: "4vCPU · 8GB", x: 530, y: 435, parent: "cl" },
      { id: "vm-app", layer: "L2", type: "vm", name: "VM app-01", sub: "8vCPU · 16GB", x: 750, y: 435, parent: "cl" },
      { id: "vm-db", layer: "L2", type: "vm", name: "VM db-01", sub: "8vCPU · 32GB", x: 640, y: 535, parent: "cl" },

      { id: "user", layer: "L3", type: "user", name: "임직원", sub: "사내 사용자", x: 180, y: 300 },
      { id: "sys", layer: "L3", type: "zoneDashed", name: "주문 시스템", x: 430, y: 370, w: 420, h: 220 },
      { id: "svc-web", layer: "L3", type: "web", name: "웹 포털", sub: "Nginx", x: 530, y: 435, parent: "sys" },
      { id: "svc-api", layer: "L3", type: "service", name: "주문 API", sub: "Spring Boot", x: 750, y: 435, parent: "sys" },
      { id: "svc-db", layer: "L3", type: "db", name: "주문 DB", sub: "PostgreSQL 15", x: 640, y: 535, parent: "sys" },
    ],
    edges: [
      { id: "e1", from: "ws-01", to: "sw-acc", kind: "network" },
      { id: "e2", from: "sw-acc", to: "sw-core", kind: "network" },
      { id: "e3", from: "rtr", to: "fw", kind: "network" },
      { id: "e4", from: "fw", to: "sw-core", kind: "network" },
      { id: "e5", from: "sw-core", to: "host-01", kind: "network" },
      { id: "e6", from: "sw-core", to: "host-02", kind: "network" },
      { id: "e7", from: "host-01", to: "stor-01", kind: "storage" },
      { id: "e8", from: "host-02", to: "stor-01", kind: "storage" },
      { id: "e9", from: "ups-1", to: "rack-a", kind: "power" },
      { id: "e10", from: "vsw", to: "vm-web", kind: "network" },
      { id: "e11", from: "vsw", to: "vm-app", kind: "network" },
      { id: "e12", from: "vsw", to: "vm-db", kind: "network" },
      { id: "e13", from: "user", to: "svc-web", kind: "data" },
      { id: "e14", from: "svc-web", to: "svc-api", kind: "data" },
      { id: "e15", from: "svc-api", to: "svc-db", kind: "data" },
    ],
    links: [
      link(1, "user", "ws-01", "uses"),
      link(2, "svc-web", "vm-web", "runs-on"),
      link(3, "svc-api", "vm-app", "runs-on"),
      link(4, "svc-db", "vm-db", "runs-on"),
      link(5, "vsw", "sw-core", "uplink"),
      link(6, "vm-web", "host-01", "runs-on"),
      link(7, "vm-app", "host-02", "runs-on"),
      link(8, "vm-db", "host-02", "runs-on"),
      link(9, "vm-db", "stor-01", "stored-on"),
      link(10, "ws-01", "z-office", "located-in"),
      link(11, "sw-acc", "z-office", "located-in"),
      link(12, "rtr", "z-dc", "located-in"),
      link(13, "fw", "z-dc", "located-in"),
      link(14, "sw-core", "z-dc", "located-in"),
      link(15, "rack-a", "z-dc", "located-in"),
      link(16, "ups-1", "z-ups", "located-in"),
    ],
    scenarios: [
      {
        id: "s1",
        name: "사내 로그인 요청",
        steps: [
          { from: "user", to: "ws-01", label: "임직원이 PC 브라우저로 포털 접속" },
          { from: "ws-01", to: "sw-acc", label: "HTTPS 패킷 송신" },
          { from: "sw-acc", to: "sw-core", label: "업링크로 코어 전달" },
          { from: "sw-core", to: "host-01", label: "VLAN 10 → host-01" },
          { from: "host-01", to: "vm-web", label: "하이퍼바이저가 web-01로 전달" },
          { from: "vm-web", to: "svc-web", label: "Nginx 수신" },
          { from: "svc-web", to: "svc-api", label: "/auth/login 호출" },
          { from: "svc-api", to: "svc-db", label: "사용자 조회 쿼리" },
          { from: "svc-db", to: "svc-api", label: "조회 결과 반환" },
          { from: "svc-api", to: "svc-web", label: "세션 토큰 발급" },
        ],
      },
      {
        id: "s2",
        name: "외부 → 웹 포털 유입",
        steps: [
          { from: "rtr", to: "fw", label: "ISP 회선으로 요청 유입" },
          { from: "fw", to: "sw-core", label: "정책 통과(443 허용)" },
          { from: "sw-core", to: "host-01", label: "DMZ VLAN → host-01" },
          { from: "host-01", to: "vm-web", label: "web-01 vNIC 수신" },
          { from: "vm-web", to: "svc-web", label: "Nginx 처리" },
        ],
      },
    ],
  };
}

/** 새 문서 — 온프레미스 기본 4레이어, 비어 있음 */
export function blankDoc(title = tr().doc.newTitle): ArchyDoc {
  const names = tr().doc.blankLayers;
  return {
    schema: SCHEMA,
    title,
    layers: [
      { id: "L0", name: names[0], kind: "site" },
      { id: "L1", name: names[1], kind: "infra" },
      { id: "L2", name: names[2], kind: "virtual" },
      { id: "L3", name: names[3], kind: "service" },
    ],
    nodes: [],
    edges: [],
    links: [],
    scenarios: [],
  };
}

/** 예제의 영어판 이름 — id 로 짝짓는다(좌표·관계는 같다) */
const EN: Record<string, string | [string, string]> = {
  title: "HQ IT infrastructure",
  L0: "Building & space",
  L1: "Infrastructure",
  L2: "Virtualization",
  L3: "Services & users",
  bldg: "HQ building",
  "z-office": "Office 3F",
  "z-dc": "Server room A",
  "z-ups": "Electrical room",
  "ws-01": ["Dev PC-07", "Windows 11"],
  "sw-acc": ["Access switch", "3F · 48 ports"],
  rtr: ["Edge router", "ISP line"],
  fw: ["Firewall", "UTM"],
  "sw-core": ["Core switch", "L3 · 10G"],
  "stor-01": ["SAN storage", "40TB"],
  cl: "vSphere cluster",
  user: ["Employees", "Internal users"],
  sys: "Order system",
  "svc-web": ["Web portal", "Nginx"],
  "svc-api": ["Order API", "Spring Boot"],
  "svc-db": ["Order DB", "PostgreSQL 15"],
  s1: "Internal login request",
  s2: "Outside → web portal",
};
const EN_STEPS: Record<string, string[]> = {
  s1: [
    "Employee opens the portal in a PC browser",
    "HTTPS packets sent",
    "Uplink to the core",
    "VLAN 10 → host-01",
    "Hypervisor hands off to web-01",
    "Nginx receives",
    "Calls /auth/login",
    "User lookup query",
    "Query result returned",
    "Session token issued",
  ],
  s2: ["Request comes in on the ISP line", "Passes policy (443 allowed)", "DMZ VLAN → host-01", "web-01 vNIC receives", "Nginx handles it"],
};

function toEnglish(doc: ArchyDoc): ArchyDoc {
  const name = (id: string, cur: string) => {
    const e = EN[id];
    return e === undefined ? cur : typeof e === "string" ? e : e[0];
  };
  return {
    ...doc,
    title: EN.title as string,
    layers: doc.layers.map((l) => ({ ...l, name: name(l.id, l.name) })),
    nodes: doc.nodes.map((n) => {
      const e = EN[n.id];
      return Array.isArray(e) ? { ...n, name: e[0], sub: e[1] } : { ...n, name: name(n.id, n.name) };
    }),
    scenarios: doc.scenarios.map((s) => ({ ...s, name: name(s.id, s.name), steps: s.steps.map((st, i) => ({ ...st, label: EN_STEPS[s.id]?.[i] ?? st.label })) })),
  };
}