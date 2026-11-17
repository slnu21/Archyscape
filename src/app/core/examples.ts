// 예제 문서 모음 — 웹판 예제 페이지(/ko/examples/<id>/)와 "이 예제로 열기"(?example=<id>)가 쓴다.
// 이름은 [한국어, English] 짝으로 한 번만 적고, 언어를 골라 ArchyDoc 을 만든다. 좌표는 바닥 1180×660 기준(일반 = 중심, 그룹 = 좌상단+w,h).

import { SCHEMA, type ArchyDoc, type Attr, type EdgeKind, type LayerKind, type LinkKind } from "./types";

export type ExampleLang = "ko" | "en";
type T2 = [string, string];

interface ExNode {
  id: string;
  layer: string;
  type: string;
  name: T2;
  sub?: T2;
  x: number;
  y: number;
  w?: number;
  h?: number;
  parent?: string;
  u?: { pos: number; size: number };
  units?: number;
  attrs?: Attr[];
}

interface ExDef {
  id: string;
  title: T2;
  layers: { id: string; kind: LayerKind; name: T2 }[];
  nodes: ExNode[];
  edges: [string, string, EdgeKind, T2?][];
  links: [string, string, LinkKind][];
  scenarios: { id: string; name: T2; steps: [string, string, T2][] }[];
}

const g = (id: string, layer: string, type: string, name: T2, x: number, y: number, w: number, h: number, more: Partial<ExNode> = {}): ExNode => ({ id, layer, type, name, x, y, w, h, ...more });
const n = (id: string, layer: string, type: string, name: T2, sub: T2 | undefined, x: number, y: number, more: Partial<ExNode> = {}): ExNode => ({ id, layer, type, name, sub, x, y, ...more });

const THREE_TIER: ExDef = {
  id: "three-tier",
  title: ["3티어 웹 서비스 구성도", "Three-tier web service"],
  layers: [
    { id: "L0", kind: "site", name: ["전산실", "Server room"] },
    { id: "L1", kind: "infra", name: ["장비", "Equipment"] },
    { id: "L2", kind: "service", name: ["서비스", "Services"] },
  ],
  nodes: [
    g("dc", "L0", "zoneDashed", ["IDC 3층 전산실", "IDC floor 3"], 40, 40, 1100, 580),
    g("z-dmz", "L0", "zone", ["DMZ", "DMZ"], 70, 80, 330, 520, { parent: "dc" }),
    g("z-int", "L0", "zone", ["내부망", "Internal network"], 440, 80, 670, 520, { parent: "dc" }),

    n("rtr", "L1", "router", ["인터넷 라우터", "Internet router"], ["ISP 회선 2개", "2 ISP lines"], 140, 150),
    n("fw", "L1", "firewall", ["방화벽", "Firewall"], ["HA 이중화", "HA pair"], 320, 150),
    n("l4", "L1", "switch", ["L4 로드밸런서", "L4 load balancer"], ["VIP :443", "VIP :443"], 235, 300),
    n("web1", "L1", "server", ["WEB-01", "WEB-01"], ["1U", "1U"], 160, 460),
    n("web2", "L1", "server", ["WEB-02", "WEB-02"], ["1U", "1U"], 320, 460),
    n("sw", "L1", "switch", ["내부 스위치", "Internal switch"], ["10G", "10G"], 980, 150),
    n("was1", "L1", "server", ["WAS-01", "WAS-01"], ["2U", "2U"], 560, 300),
    n("was2", "L1", "server", ["WAS-02", "WAS-02"], ["2U", "2U"], 760, 300),
    n("db1", "L1", "server", ["DB-01", "DB-01"], ["주 · 2U", "primary · 2U"], 560, 480),
    n("db2", "L1", "server", ["DB-02", "DB-02"], ["대기 · 2U", "standby · 2U"], 760, 480),
    n("bak", "L1", "storage", ["백업 스토리지", "Backup storage"], ["NAS 40TB", "NAS 40TB"], 980, 480),

    n("cust", "L2", "user", ["고객", "Customers"], ["인터넷", "Internet"], 140, 150),
    n("s-web1", "L2", "web", ["웹 서버", "Web server"], ["Nginx", "Nginx"], 160, 460),
    n("s-web2", "L2", "web", ["웹 서버", "Web server"], ["Nginx", "Nginx"], 320, 460),
    n("s-app1", "L2", "service", ["주문 API", "Order API"], ["Tomcat", "Tomcat"], 560, 300),
    n("s-app2", "L2", "service", ["주문 API", "Order API"], ["Tomcat", "Tomcat"], 760, 300),
    n("s-db1", "L2", "db", ["주문 DB", "Order DB"], ["PostgreSQL · 주", "PostgreSQL · primary"], 560, 480),
    n("s-db2", "L2", "db", ["주문 DB 대기", "Order DB standby"], ["스트리밍 복제", "streaming replica"], 760, 480),
  ],
  edges: [
    ["rtr", "fw", "network"],
    ["fw", "l4", "network"],
    ["l4", "web1", "network"],
    ["l4", "web2", "network"],
    ["fw", "sw", "network", ["내부 구간", "inside leg"]],
    ["sw", "was1", "network"],
    ["sw", "was2", "network"],
    ["sw", "db1", "network"],
    ["sw", "db2", "network"],
    ["db1", "bak", "storage", ["야간 백업", "nightly backup"]],
    ["cust", "s-web1", "data"],
    ["cust", "s-web2", "data"],
    ["s-web1", "s-app1", "data"],
    ["s-web2", "s-app2", "data"],
    ["s-app1", "s-db1", "data"],
    ["s-app2", "s-db1", "data"],
    ["s-db1", "s-db2", "logical", ["복제", "replication"]],
  ],
  links: [
    ["cust", "rtr", "uses"],
    ["s-web1", "web1", "runs-on"],
    ["s-web2", "web2", "runs-on"],
    ["s-app1", "was1", "runs-on"],
    ["s-app2", "was2", "runs-on"],
    ["s-db1", "db1", "runs-on"],
    ["s-db2", "db2", "runs-on"],
    ["rtr", "z-dmz", "located-in"],
    ["fw", "z-dmz", "located-in"],
    ["l4", "z-dmz", "located-in"],
    ["web1", "z-dmz", "located-in"],
    ["web2", "z-dmz", "located-in"],
    ["sw", "z-int", "located-in"],
    ["was1", "z-int", "located-in"],
    ["was2", "z-int", "located-in"],
    ["db1", "z-int", "located-in"],
    ["db2", "z-int", "located-in"],
    ["bak", "z-int", "located-in"],
  ],
  scenarios: [
    {
      id: "s1",
      name: ["고객 주문 요청", "Customer places an order"],
      steps: [
        ["cust", "rtr", ["고객이 쇼핑몰 주소로 접속", "Customer opens the shop"]],
        ["rtr", "fw", ["인터넷 회선으로 유입", "Arrives on the ISP line"]],
        ["fw", "l4", ["443 허용", "443 allowed"]],
        ["l4", "web1", ["VIP 가 WEB-01 로 분배", "VIP sends it to WEB-01"]],
        ["web1", "s-web1", ["Nginx 수신", "Nginx receives"]],
        ["s-web1", "s-app1", ["/api/orders 프록시", "Proxies /api/orders"]],
        ["s-app1", "s-db1", ["주문 저장", "Saves the order"]],
        ["s-db1", "s-db2", ["대기 DB 로 복제", "Replicated to standby"]],
      ],
    },
  ],
};

const DR_PAIR: ExDef = {
  id: "dr-pair",
  title: ["DR 이중화 구성도", "Disaster recovery pair"],
  layers: [
    { id: "L0", kind: "site", name: ["센터", "Sites"] },
    { id: "L1", kind: "infra", name: ["장비", "Equipment"] },
    { id: "L2", kind: "service", name: ["서비스", "Services"] },
  ],
  nodes: [
    g("main", "L0", "zone", ["주 센터 (서울)", "Primary site (Seoul)"], 40, 40, 500, 580),
    g("dr", "L0", "zone", ["DR 센터 (대전)", "DR site (Daejeon)"], 640, 40, 500, 580),

    n("m-fw", "L1", "firewall", ["방화벽", "Firewall"], ["주 센터", "primary"], 160, 130),
    n("m-sw", "L1", "switch", ["코어 스위치", "Core switch"], ["주 센터", "primary"], 290, 250),
    n("m-ap", "L1", "server", ["AP 서버", "App server"], ["주 센터", "primary"], 160, 390),
    n("m-db", "L1", "server", ["DB 서버", "DB server"], ["주 센터", "primary"], 420, 390),
    n("m-st", "L1", "storage", ["스토리지 (원본)", "Storage (source)"], ["100TB", "100TB"], 290, 540),
    n("d-fw", "L1", "firewall", ["방화벽", "Firewall"], ["DR", "DR"], 760, 130),
    n("d-sw", "L1", "switch", ["코어 스위치", "Core switch"], ["DR", "DR"], 890, 250),
    n("d-ap", "L1", "server", ["AP 서버", "App server"], ["DR · 대기", "DR · standby"], 760, 390),
    n("d-db", "L1", "server", ["DB 서버", "DB server"], ["DR · 대기", "DR · standby"], 1020, 390),
    n("d-st", "L1", "storage", ["스토리지 (복제본)", "Storage (replica)"], ["100TB", "100TB"], 890, 540),

    n("user", "L2", "user", ["사용자", "Users"], ["같은 주소로 접속", "same address"], 590, 580),
    n("gslb", "L2", "service", ["GSLB · DNS", "GSLB · DNS"], ["상태 감시", "health checks"], 590, 130),
    n("m-app", "L2", "service", ["업무 시스템", "Business app"], ["운영", "active"], 160, 390),
    n("m-dbs", "L2", "db", ["업무 DB", "Business DB"], ["운영", "active"], 420, 390),
    n("d-app", "L2", "service", ["업무 시스템", "Business app"], ["대기", "standby"], 760, 390),
    n("d-dbs", "L2", "db", ["업무 DB", "Business DB"], ["대기", "standby"], 1020, 390),
  ],
  edges: [
    ["m-fw", "m-sw", "network"],
    ["m-sw", "m-ap", "network"],
    ["m-sw", "m-db", "network"],
    ["m-db", "m-st", "storage"],
    ["d-fw", "d-sw", "network"],
    ["d-sw", "d-ap", "network"],
    ["d-sw", "d-db", "network"],
    ["d-db", "d-st", "storage"],
    ["m-fw", "d-fw", "network", ["전용 회선 1G", "1G leased line"]],
    ["m-st", "d-st", "storage", ["비동기 복제 · RPO 15분", "async replication · RPO 15 min"]],
    ["user", "gslb", "data", ["도메인 조회", "DNS lookup"]],
    ["gslb", "m-app", "data", ["평시", "normal"]],
    ["gslb", "d-app", "logical", ["장애 시 전환", "on failover"]],
    ["m-app", "m-dbs", "data"],
    ["d-app", "d-dbs", "data"],
    ["m-dbs", "d-dbs", "logical", ["로그 복제", "log shipping"]],
  ],
  links: [
    ["m-app", "m-ap", "runs-on"],
    ["m-dbs", "m-db", "runs-on"],
    ["m-dbs", "m-st", "stored-on"],
    ["d-app", "d-ap", "runs-on"],
    ["d-dbs", "d-db", "runs-on"],
    ["d-dbs", "d-st", "stored-on"],
    ["gslb", "m-fw", "uses"],
    ...(["m-fw", "m-sw", "m-ap", "m-db", "m-st"].map((id) => [id, "main", "located-in"]) as [string, string, LinkKind][]),
    ...(["d-fw", "d-sw", "d-ap", "d-db", "d-st"].map((id) => [id, "dr", "located-in"]) as [string, string, LinkKind][]),
  ],
  scenarios: [
    {
      id: "s1",
      name: ["주 센터 장애 → DR 전환", "Primary fails → switch to DR"],
      steps: [
        ["m-st", "d-st", ["평시: 15분마다 스토리지 복제", "Normally: storage replicates every 15 min"]],
        ["m-dbs", "d-dbs", ["DB 로그 복제", "DB logs shipped"]],
        ["gslb", "d-app", ["주 센터 응답 없음 → DR 로 전환", "Primary stops answering → switch to DR"]],
        ["d-app", "d-dbs", ["DR 업무 시스템 기동 · 대기 DB 승격", "DR app starts · standby DB promoted"]],
        ["user", "gslb", ["사용자는 같은 주소로 다시 접속", "Users reconnect to the same address"]],
      ],
    },
  ],
};

const ip = (v: string): Attr[] => [{ key: "IP", value: v, pin: true }];

const RACK_42U: ExDef = {
  id: "rack-42u",
  title: ["42U 랙 실장도", "42U rack layout"],
  layers: [
    { id: "L0", kind: "site", name: ["전산실", "Server room"] },
    { id: "L1", kind: "infra", name: ["랙 장비", "Rack equipment"] },
  ],
  nodes: [
    g("room", "L0", "zone", ["전산실 B열", "Server room, row B"], 40, 40, 1100, 580),
    g("cold", "L0", "zoneDashed", ["냉복도", "Cold aisle"], 70, 80, 200, 520, { parent: "room" }),

    g("rack", "L1", "rack", ["Rack B-03 · 42U", "Rack B-03 · 42U"], 360, 50, 460, 560, { units: 42 }),
    n("tor1", "L1", "switch", ["ToR 스위치 A", "ToR switch A"], ["25G · 48포트", "25G · 48 ports"], 480, 110, { parent: "rack", u: { pos: 42, size: 1 } }),
    n("tor2", "L1", "switch", ["ToR 스위치 B", "ToR switch B"], ["25G · 48포트", "25G · 48 ports"], 700, 110, { parent: "rack", u: { pos: 41, size: 1 } }),
    n("fw", "L1", "firewall", ["방화벽", "Firewall"], ["1U", "1U"], 480, 210, { parent: "rack", u: { pos: 39, size: 1 } }),
    n("mgmt", "L1", "switch", ["관리 스위치", "Management switch"], ["iDRAC·IPMI", "iDRAC·IPMI"], 700, 210, { parent: "rack", u: { pos: 38, size: 1 } }),
    n("db1", "L1", "server", ["DB-01", "DB-01"], ["2U", "2U"], 480, 310, { parent: "rack", u: { pos: 30, size: 2 }, attrs: ip("10.10.3.11") }),
    n("db2", "L1", "server", ["DB-02", "DB-02"], ["2U", "2U"], 700, 310, { parent: "rack", u: { pos: 28, size: 2 }, attrs: ip("10.10.3.12") }),
    n("app1", "L1", "server", ["APP-01", "APP-01"], ["1U", "1U"], 480, 410, { parent: "rack", u: { pos: 20, size: 1 }, attrs: ip("10.10.3.21") }),
    n("app2", "L1", "server", ["APP-02", "APP-02"], ["1U", "1U"], 700, 410, { parent: "rack", u: { pos: 19, size: 1 }, attrs: ip("10.10.3.22") }),
    n("st", "L1", "storage", ["스토리지", "Storage"], ["4U · 60TB", "4U · 60TB"], 480, 520, { parent: "rack", u: { pos: 8, size: 4 } }),
    n("ups", "L1", "ups", ["랙 UPS", "Rack UPS"], ["3U · 3kVA", "3U · 3kVA"], 700, 520, { parent: "rack", u: { pos: 1, size: 3 } }),
    n("core", "L1", "switch", ["코어 스위치", "Core switch"], ["B열 끝", "end of row B"], 1000, 110),
  ],
  edges: [
    ["tor1", "core", "network", ["업링크 25G×2", "uplink 25G×2"]],
    ["tor2", "core", "network", ["업링크 25G×2", "uplink 25G×2"]],
    ["fw", "tor1", "network"],
    ["tor1", "db1", "network"],
    ["tor1", "app1", "network"],
    ["tor2", "db2", "network"],
    ["tor2", "app2", "network"],
    ["db1", "st", "storage", ["iSCSI", "iSCSI"]],
    ["db2", "st", "storage", ["iSCSI", "iSCSI"]],
    ["ups", "st", "power"],
  ],
  links: [
    ["rack", "room", "located-in"],
    ["core", "room", "located-in"],
  ],
  scenarios: [
    {
      id: "s1",
      name: ["APP → DB 요청 경로", "App → DB request path"],
      steps: [
        ["app1", "tor1", ["APP-01 이 DB 질의 송신", "APP-01 sends a DB query"]],
        ["tor1", "db1", ["같은 랙 ToR 에서 DB-01 로", "ToR in the same rack forwards to DB-01"]],
        ["db1", "st", ["데이터 블록 읽기", "Reads data blocks"]],
      ],
    },
  ],
};

const NET_SEPARATION: ExDef = {
  id: "net-separation",
  title: ["망 분리 구성도", "Network separation"],
  layers: [
    { id: "L0", kind: "site", name: ["공간·망 구역", "Space & zones"] },
    { id: "L1", kind: "infra", name: ["장비", "Equipment"] },
    { id: "L2", kind: "virtual", name: ["가상화 (VDI)", "Virtualization (VDI)"] },
    { id: "L3", kind: "service", name: ["서비스·사용자", "Services & users"] },
  ],
  nodes: [
    g("hq", "L0", "zoneDashed", ["본사 사옥", "Head office"], 40, 40, 1100, 580),
    g("z-biz", "L0", "zone", ["업무망 (내부)", "Business network"], 70, 90, 470, 510, { parent: "hq" }),
    g("z-net", "L0", "zone", ["인터넷망", "Internet network"], 650, 90, 460, 510, { parent: "hq" }),

    n("biz-sw", "L1", "switch", ["업무망 스위치", "Business switch"], undefined, 200, 180),
    n("biz-pc", "L1", "workstation", ["업무 PC", "Work PC"], ["인터넷 차단", "no internet"], 200, 340),
    n("biz-srv", "L1", "server", ["업무 서버", "Business server"], undefined, 420, 180),
    n("biz-fw", "L1", "firewall", ["내부 방화벽", "Internal firewall"], undefined, 420, 340),
    n("link-srv", "L1", "server", ["망연계 서버", "Cross-domain server"], ["자료 전송", "file transfer"], 595, 500),
    n("net-sw", "L1", "switch", ["인터넷망 스위치", "Internet switch"], undefined, 790, 180),
    n("net-fw", "L1", "firewall", ["인터넷 방화벽", "Internet firewall"], undefined, 1000, 180),
    n("vdi-host", "L1", "server", ["VDI 호스트", "VDI host"], ["2U", "2U"], 850, 380),

    g("vdi", "L2", "cluster", ["인터넷 VDI 풀", "Internet VDI pool"], 700, 290, 330, 180),
    n("vm1", "L2", "vm", ["VDI #1", "VDI #1"], ["Windows", "Windows"], 790, 380, { parent: "vdi" }),
    n("vm2", "L2", "vm", ["VDI #2", "VDI #2"], ["Windows", "Windows"], 940, 380, { parent: "vdi" }),

    n("staff", "L3", "user", ["임직원", "Employees"], undefined, 200, 340),
    n("mail", "L3", "service", ["그룹웨어·메일", "Groupware & mail"], ["업무망 전용", "business only"], 420, 180),
    n("xfer", "L3", "service", ["자료 반출입 승인", "Transfer approval"], ["결재 후 전송", "approve, then send"], 595, 500),
    n("inet", "L3", "web", ["외부 웹사이트", "Outside websites"], ["VDI 화면으로만", "via VDI only"], 1000, 180),
  ],
  edges: [
    ["biz-pc", "biz-sw", "network"],
    ["biz-sw", "biz-srv", "network"],
    ["biz-sw", "biz-fw", "network"],
    ["biz-fw", "link-srv", "network"],
    ["link-srv", "net-sw", "network"],
    ["net-sw", "vdi-host", "network"],
    ["net-sw", "net-fw", "network"],
    ["staff", "mail", "data"],
    ["staff", "inet", "data", ["VDI 화면 전송", "VDI screen only"]],
    ["staff", "xfer", "data", ["파일 반출입 신청", "file transfer request"]],
  ],
  links: [
    ["staff", "biz-pc", "uses"],
    ["staff", "vm1", "uses"],
    ["mail", "biz-srv", "runs-on"],
    ["xfer", "link-srv", "runs-on"],
    ["inet", "net-fw", "uses"],
    ["vm1", "vdi-host", "runs-on"],
    ["vm2", "vdi-host", "runs-on"],
    ["vdi", "vdi-host", "runs-on"],
    ...(["biz-sw", "biz-pc", "biz-srv", "biz-fw"].map((id) => [id, "z-biz", "located-in"]) as [string, string, LinkKind][]),
    ...(["net-sw", "net-fw", "vdi-host"].map((id) => [id, "z-net", "located-in"]) as [string, string, LinkKind][]),
    ["link-srv", "hq", "located-in"],
  ],
  scenarios: [
    {
      id: "s1",
      name: ["인터넷 자료를 업무망으로", "Bringing an internet file inside"],
      steps: [
        ["staff", "vm1", ["VDI 로 인터넷 접속, 자료 내려받기", "Browse the internet in VDI and download"]],
        ["vm1", "xfer", ["망연계에 반입 신청", "Request an inbound transfer"]],
        ["xfer", "link-srv", ["승인 후 전송", "Sent after approval"]],
        ["link-srv", "biz-srv", ["업무망 서버로 전달", "Delivered to the business server"]],
        ["biz-srv", "biz-pc", ["업무 PC 에서 열람", "Opened on the work PC"]],
      ],
    },
  ],
};

const DEFS = [THREE_TIER, DR_PAIR, RACK_42U, NET_SEPARATION];
export const EXAMPLE_IDS = DEFS.map((d) => d.id);
export const isExampleId = (id: string | null | undefined): id is string => !!id && EXAMPLE_IDS.includes(id);

/** 예제 문서. 모르는 id 면 null */
export function exampleDoc(id: string, lang: ExampleLang): ArchyDoc | null {
  const d = DEFS.find((x) => x.id === id);
  if (!d) return null;
  const i = lang === "en" ? 1 : 0;
  return {
    schema: SCHEMA,
    title: d.title[i],
    layers: d.layers.map((l) => ({ id: l.id, name: l.name[i], kind: l.kind })),
    nodes: d.nodes.map(({ name, sub, ...rest }) => ({ ...rest, name: name[i], ...(sub ? { sub: sub[i] } : {}) })),
    edges: d.edges.map(([from, to, kind, label], k) => ({ id: `ed${k + 1}`, from, to, kind, ...(label ? { label: label[i] } : {}) })),
    links: d.links.map(([from, to, kind], k) => ({ id: `ln${k + 1}`, from, to, kind })),
    scenarios: d.scenarios.map((s) => ({ id: s.id, name: s.name[i], steps: s.steps.map(([from, to, label]) => ({ from, to, label: label[i] })) })),
  };
}
