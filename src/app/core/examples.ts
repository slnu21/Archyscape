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
  /** 사용자 정의 개체(ExDef.types)의 id */
  custom?: string;
}

interface ExDef {
  id: string;
  title: T2;
  layers: { id: string; kind: LayerKind; name: T2 }[];
  nodes: ExNode[];
  edges: [string, string, EdgeKind, T2?][];
  links: [string, string, LinkKind][];
  scenarios: { id: string; name: T2; steps: [string, string, T2][] }[];
  /** 사용자 정의 개체 종류(항온항습기처럼 기본 팔레트에 없는 것) */
  types?: { id: string; label: T2; base: string; glyph?: string }[];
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

const at = (ids: string[], zone: string) => ids.map((id) => [id, zone, "located-in"]) as [string, string, LinkKind][];

const FIREWALL_HA: ExDef = {
  id: "firewall-ha",
  title: ["방화벽 이중화(HA) 구성도", "Firewall HA pair"],
  layers: [
    { id: "L0", kind: "site", name: ["망 구간", "Network zones"] },
    { id: "L1", kind: "infra", name: ["장비", "Equipment"] },
    { id: "L2", kind: "service", name: ["트래픽", "Traffic"] },
  ],
  nodes: [
    g("room", "L0", "zoneDashed", ["전산실", "Server room"], 40, 40, 1100, 580),
    g("z-out", "L0", "zone", ["외부 구간 (Untrust)", "Outside (untrust)"], 70, 70, 700, 220, { parent: "room" }),
    g("z-ha", "L0", "zone", ["방화벽 HA 쌍", "Firewall HA pair"], 70, 310, 700, 120, { parent: "room" }),
    g("z-in", "L0", "zone", ["내부 구간 (Trust)", "Inside (trust)"], 70, 450, 700, 160, { parent: "room" }),
    g("z-dmz", "L0", "zone", ["DMZ", "DMZ"], 820, 310, 290, 300, { parent: "room" }),

    n("isp1", "L1", "router", ["ISP-A 라우터", "ISP-A router"], ["회선 1G", "1G line"], 230, 140),
    n("isp2", "L1", "router", ["ISP-B 라우터", "ISP-B router"], ["회선 1G", "1G line"], 610, 140),
    n("osw1", "L1", "switch", ["외부 스위치 A", "Outside switch A"], undefined, 230, 240),
    n("osw2", "L1", "switch", ["외부 스위치 B", "Outside switch B"], undefined, 610, 240),
    n("fw1", "L1", "firewall", ["FW-A", "FW-A"], ["Active", "active"], 230, 370),
    n("fw2", "L1", "firewall", ["FW-B", "FW-B"], ["Standby", "standby"], 610, 370),
    n("csw1", "L1", "switch", ["코어 스위치 A", "Core switch A"], undefined, 230, 530),
    n("csw2", "L1", "switch", ["코어 스위치 B", "Core switch B"], undefined, 610, 530),
    n("dmzsw", "L1", "switch", ["DMZ 스위치", "DMZ switch"], undefined, 965, 400),
    n("websrv", "L1", "server", ["공개 웹 서버", "Public web server"], undefined, 965, 530),

    n("inet", "L2", "user", ["인터넷 사용자", "Internet users"], undefined, 420, 140),
    n("vip", "L2", "service", ["외부 VIP", "Outside VIP"], ["203.0.113.10", "203.0.113.10"], 420, 370),
    n("inuser", "L2", "user", ["내부 사용자", "Inside users"], ["게이트웨이 = 내부 VIP", "gateway = inside VIP"], 420, 530),
    n("pubweb", "L2", "web", ["회사 홈페이지", "Company website"], ["HTTPS", "HTTPS"], 965, 530),
  ],
  edges: [
    ["isp1", "osw1", "network"],
    ["isp2", "osw2", "network"],
    ["osw1", "osw2", "network", ["스위치 간 연결", "inter-switch link"]],
    ["osw1", "fw1", "network"],
    ["osw2", "fw2", "network"],
    ["fw1", "fw2", "network", ["HA 링크 · 하트비트·세션 동기화", "HA link · heartbeat & session sync"]],
    ["fw1", "csw1", "network"],
    ["fw2", "csw2", "network"],
    ["csw1", "csw2", "network", ["스택", "stack"]],
    ["fw1", "dmzsw", "network"],
    ["fw2", "dmzsw", "network"],
    ["dmzsw", "websrv", "network"],
    ["inet", "vip", "data", ["443 접속", "connects on 443"]],
    ["vip", "pubweb", "data", ["목적지 NAT", "destination NAT"]],
    ["inuser", "vip", "data", ["인터넷 출구", "way out to the internet"]],
  ],
  links: [
    ["inet", "isp1", "uses"],
    ["vip", "fw1", "runs-on"],
    ["inuser", "csw1", "uses"],
    ["pubweb", "websrv", "runs-on"],
    ...at(["isp1", "isp2", "osw1", "osw2"], "z-out"),
    ...at(["fw1", "fw2"], "z-ha"),
    ...at(["csw1", "csw2"], "z-in"),
    ...at(["dmzsw", "websrv"], "z-dmz"),
  ],
  scenarios: [
    {
      id: "s1",
      name: ["Active 장애 → Standby 전환", "Active fails → standby takes over"],
      steps: [
        ["inet", "vip", ["평시: 외부 VIP 로 접속", "Normally: users reach the outside VIP"]],
        ["vip", "fw1", ["Active FW-A 가 VIP 를 갖고 처리", "Active FW-A owns the VIP and handles traffic"]],
        ["fw1", "fw2", ["세션 테이블을 HA 링크로 실시간 동기화", "Session table synced over the HA link"]],
        ["fw2", "vip", ["FW-A 하트비트 끊김 → FW-B 가 VIP·가상 MAC 인수, GARP 로 알림", "FW-A heartbeat lost → FW-B takes the VIP and virtual MAC, announces it with GARP"]],
        ["fw2", "dmzsw", ["동기화된 세션 그대로 트래픽 처리 계속", "Traffic continues on the synced sessions"]],
      ],
    },
  ],
};

const HOSTS = ["esx1", "esx2", "esx3", "esx4"];

const VMWARE_CLUSTER: ExDef = {
  id: "vmware-cluster",
  title: ["VMware 클러스터 구성도", "VMware cluster"],
  layers: [
    { id: "L0", kind: "infra", name: ["물리 장비", "Physical hardware"] },
    { id: "L1", kind: "virtual", name: ["vSphere 클러스터", "vSphere cluster"] },
    { id: "L2", kind: "service", name: ["업무 서비스", "Business services"] },
  ],
  nodes: [
    n("tora", "L0", "switch", ["ToR 스위치 A", "ToR switch A"], ["25G", "25G"], 330, 110),
    n("torb", "L0", "switch", ["ToR 스위치 B", "ToR switch B"], ["25G", "25G"], 830, 110),
    ...HOSTS.map((id, i) => n(id, "L0", "server", [`ESXi-0${i + 1}`, `ESXi-0${i + 1}`], ["2소켓 · 512GB", "2 sockets · 512GB"], 190 + i * 250, 300)),
    n("sana", "L0", "switch", ["SAN 스위치 A", "SAN switch A"], ["FC 패브릭 A", "FC fabric A"], 330, 440),
    n("sanb", "L0", "switch", ["SAN 스위치 B", "SAN switch B"], ["FC 패브릭 B", "FC fabric B"], 830, 440),
    n("stor", "L0", "storage", ["공유 스토리지", "Shared storage"], ["이중 컨트롤러", "dual controllers"], 580, 570),

    n("vds", "L1", "vswitch", ["분산 스위치 (vDS)", "Distributed switch (vDS)"], ["관리·vMotion·VM", "mgmt · vMotion · VM"], 580, 110),
    g("cl", "L1", "cluster", ["운영 클러스터 · HA·DRS", "Prod cluster · HA & DRS"], 90, 220, 1000, 170),
    n("vc", "L1", "vm", ["vCenter", "vCenter"], ["관리 VM", "management VM"], 190, 300, { parent: "cl" }),
    n("vmweb", "L1", "vm", ["WEB-VM", "WEB-VM"], ["Linux", "Linux"], 440, 300, { parent: "cl" }),
    n("vmwas", "L1", "vm", ["WAS-VM", "WAS-VM"], ["Linux", "Linux"], 690, 300, { parent: "cl" }),
    n("vmdb", "L1", "vm", ["DB-VM", "DB-VM"], ["Linux", "Linux"], 940, 300, { parent: "cl" }),
    n("ds", "L1", "storage", ["데이터스토어 DS-01", "Datastore DS-01"], ["VMFS · 공유 LUN", "VMFS · shared LUN"], 580, 570),

    n("admin", "L2", "user", ["관리자", "Admin"], ["vSphere Client", "vSphere Client"], 190, 110),
    n("portal", "L2", "web", ["업무 포털", "Business portal"], undefined, 440, 300),
    n("api", "L2", "service", ["업무 API", "Business API"], undefined, 690, 300),
    n("bizdb", "L2", "db", ["업무 DB", "Business DB"], undefined, 940, 300),
  ],
  edges: [
    ["tora", "torb", "network", ["스위치 간 연결", "inter-switch link"]],
    ...HOSTS.flatMap((h): [string, string, EdgeKind][] => [
      [h, "tora", "network"],
      [h, "torb", "network"],
      [h, "sana", "storage"],
      [h, "sanb", "storage"],
    ]),
    ["sana", "stor", "storage", ["멀티패스", "multipath"]],
    ["sanb", "stor", "storage", ["멀티패스", "multipath"]],
    ["vds", "vc", "network"],
    ["vds", "vmweb", "network"],
    ["vds", "vmwas", "network"],
    ["vds", "vmdb", "network"],
    ["vmweb", "ds", "storage"],
    ["vmwas", "ds", "storage"],
    ["vmdb", "ds", "storage"],
    ["portal", "api", "data"],
    ["api", "bizdb", "data"],
  ],
  links: [
    ["vc", "esx1", "runs-on"],
    ["vmweb", "esx2", "runs-on"],
    ["vmwas", "esx3", "runs-on"],
    ["vmdb", "esx4", "runs-on"],
    ["ds", "stor", "stored-on"],
    ["vds", "tora", "uplink"],
    ["vds", "torb", "uplink"],
    ["portal", "vmweb", "runs-on"],
    ["api", "vmwas", "runs-on"],
    ["bizdb", "vmdb", "runs-on"],
    ["admin", "vc", "uses"],
  ],
  scenarios: [
    {
      id: "s1",
      name: ["호스트 장애 → vSphere HA 재시작", "Host fails → vSphere HA restart"],
      steps: [
        ["esx3", "esx1", ["ESXi-03 응답 없음 — HA 기본 호스트가 네트워크·데이터스토어 하트비트로 장애 판정", "ESXi-03 goes silent — the HA primary host checks network and datastore heartbeats and declares it failed"]],
        ["vmwas", "ds", ["WAS-VM 파일은 공유 데이터스토어에 그대로 있음", "WAS-VM files are still on the shared datastore"]],
        ["ds", "esx4", ["ESXi-04 가 WAS-VM 을 재시작(부팅하는 동안 중단)", "ESXi-04 restarts WAS-VM (down while it boots)"]],
        ["vmwas", "api", ["업무 API 다시 기동", "The business API is back"]],
      ],
    },
    {
      id: "s2",
      name: ["유지보수 — vMotion 으로 호스트 비우기", "Maintenance — empty a host with vMotion"],
      steps: [
        ["admin", "vc", ["관리자가 ESXi-02 를 유지보수 모드로", "Admin puts ESXi-02 into maintenance mode"]],
        ["vc", "vmweb", ["DRS 가 WEB-VM 을 옮길 호스트를 고름", "DRS picks a new host for WEB-VM"]],
        ["esx2", "esx1", ["vMotion: 메모리 상태를 복사해 중단 없이 이동", "vMotion copies memory state and moves it with no downtime"]],
      ],
    },
  ],
};

const BACKUP: ExDef = {
  id: "backup",
  title: ["백업 구성도", "Backup architecture"],
  layers: [
    { id: "L0", kind: "site", name: ["장소", "Locations"] },
    { id: "L1", kind: "infra", name: ["장비", "Equipment"] },
    { id: "L2", kind: "service", name: ["백업 작업", "Backup jobs"] },
  ],
  nodes: [
    g("z-main", "L0", "zone", ["주 전산실", "Main server room"], 40, 40, 760, 580),
    g("z-off", "L0", "zone", ["소산 보관 (원격지)", "Off-site"], 840, 40, 300, 580),

    n("db", "L1", "server", ["DB 서버", "DB server"], undefined, 160, 140),
    n("file", "L1", "server", ["파일 서버", "File server"], undefined, 400, 140),
    n("esx", "L1", "server", ["가상화 호스트", "Virtualization host"], ["VM 20대", "20 VMs"], 640, 140),
    n("bsw", "L1", "switch", ["백업 스위치", "Backup switch"], ["백업 전용망 10G", "backup network 10G"], 160, 310),
    n("bksrv", "L1", "server", ["백업 서버", "Backup server"], ["일정·카탈로그", "schedules · catalog"], 400, 310),
    n("disk", "L1", "storage", ["디스크 백업 저장소", "Disk backup target"], ["중복 제거 · 30일", "dedup · 30 days"], 250, 490),
    n("tape", "L1", "storage", ["테이프 라이브러리", "Tape library"], ["LTO-9 · 1년", "LTO-9 · 1 year"], 560, 490),
    n("remote", "L1", "storage", ["원격지 백업 저장소", "Remote backup target"], ["불변(Immutable)", "immutable"], 990, 300),
    n("vault", "L1", "storage", ["테이프 금고", "Tape vault"], ["오프라인 보관", "offline"], 990, 500),

    n("job-db", "L2", "service", ["DB 백업", "DB backup"], ["전체 매일 · 로그 15분", "full daily · logs 15 min"], 160, 140),
    n("job-file", "L2", "service", ["파일 서버 백업", "File server backup"], ["증분 매일 · 전체 주말", "incr. daily · full weekly"], 400, 140),
    n("job-vm", "L2", "service", ["VM 이미지 백업", "VM image backup"], ["스냅숏 기반", "snapshot-based"], 640, 140),
    n("cat", "L2", "db", ["백업 카탈로그", "Backup catalog"], ["무엇이 언제 어디에", "what, when, where"], 400, 310),
    n("op", "L2", "user", ["백업 담당자", "Backup operator"], ["복구 훈련 분기 1회", "restore drill quarterly"], 640, 310),
  ],
  edges: [
    ["db", "bsw", "network"],
    ["file", "bsw", "network"],
    ["esx", "bsw", "network"],
    ["bsw", "bksrv", "network"],
    ["bksrv", "disk", "storage", ["1차 백업", "first copy"]],
    ["disk", "tape", "storage", ["2차 복사", "second copy"]],
    ["disk", "remote", "network", ["WAN 복제 · 매일", "WAN replication · daily"]],
    ["tape", "vault", "logical", ["매주 반출", "sent off-site weekly"]],
    ["job-db", "cat", "data"],
    ["job-file", "cat", "data"],
    ["job-vm", "cat", "data"],
    ["op", "cat", "data", ["복구 시점 조회", "look up restore points"]],
  ],
  links: [
    ["job-db", "db", "uses"],
    ["job-file", "file", "uses"],
    ["job-vm", "esx", "uses"],
    ["cat", "bksrv", "runs-on"],
    ...at(["db", "file", "esx", "bsw", "bksrv", "disk", "tape"], "z-main"),
    ...at(["remote", "vault"], "z-off"),
  ],
  scenarios: [
    {
      id: "s1",
      name: ["3-2-1 백업 한 바퀴", "One round of 3-2-1 backup"],
      steps: [
        ["db", "bsw", ["01:00 DB 전체 백업 시작 — 백업 전용망으로", "01:00 full DB backup starts — over the backup network"]],
        ["bsw", "bksrv", ["백업 서버가 받아 중복 제거", "The backup server receives and deduplicates"]],
        ["bksrv", "disk", ["1차: 디스크 저장소에 기록(빠른 복구용)", "Copy 1: written to disk (fast restores)"]],
        ["disk", "tape", ["2차: 다른 매체(테이프)에 복사", "Copy 2: on a different medium (tape)"]],
        ["disk", "remote", ["소산: 원격지로 복제 — 불변 보관", "Off-site: replicated to the remote target, immutable"]],
        ["tape", "vault", ["주 1회 테이프 반출, 오프라인 보관", "Tapes leave the building weekly, kept offline"]],
      ],
    },
    {
      id: "s2",
      name: ["DB 복구", "Restoring the DB"],
      steps: [
        ["op", "cat", ["복구할 시점(어제 23:00) 선택", "Pick the restore point (yesterday 23:00)"]],
        ["cat", "disk", ["카탈로그가 그 시점 백업 위치를 알려 줌", "The catalog says where that backup lives"]],
        ["disk", "bksrv", ["백업 서버가 데이터 읽기", "The backup server reads it"]],
        ["bksrv", "db", ["DB 서버에 복원 → 로그 적용으로 23:00 까지", "Restored to the DB server, logs replayed up to 23:00"]],
      ],
    },
  ],
};

const rack = (id: string, name: string, x: number, y: number) => g(id, "L1", "rack", [name, name], x, y, 100, 80, { units: 42 });
const RACKS_A = ["a1", "a2", "a3", "a4", "a5"];
const RACKS_B = ["b1", "b2", "b3", "b4", "b5"];

const SERVER_ROOM: ExDef = {
  id: "server-room",
  title: ["전산실(서버실) 배치도", "Server room layout"],
  types: [
    { id: "t-crac", label: ["항온항습기", "CRAC unit"], base: "ups", glyph: "AC" },
    { id: "t-pdp", label: ["분전반", "Distribution panel"], base: "ups", glyph: "PD" },
    { id: "t-fire", label: ["가스 소화 설비", "Gas fire suppression"], base: "note", glyph: "FS" },
  ],
  layers: [
    { id: "L0", kind: "site", name: ["평면", "Floor plan"] },
    { id: "L1", kind: "infra", name: ["랙·설비", "Racks & facilities"] },
  ],
  nodes: [
    g("room", "L0", "zone", ["전산실 2층 · 이중마루", "Server room, 2F · raised floor"], 40, 40, 1100, 580),
    g("hota", "L0", "zoneDashed", ["열복도 A", "Hot aisle A"], 110, 80, 620, 70, { parent: "room" }),
    g("cold", "L0", "zoneDashed", ["냉복도 (타공판)", "Cold aisle (perforated tiles)"], 110, 240, 620, 90, { parent: "room" }),
    g("hotb", "L0", "zoneDashed", ["열복도 B", "Hot aisle B"], 110, 420, 620, 70, { parent: "room" }),
    g("power", "L0", "zone", ["UPS·배전실", "UPS & power room"], 880, 70, 230, 350, { parent: "room" }),
    g("door", "L0", "zoneDashed", ["출입구 · 반입 통로", "Entrance & loading path"], 110, 530, 620, 70, { parent: "room" }),

    ...RACKS_A.map((id, i) => rack(id, `A-0${i + 1}`, 120 + i * 120, 155)),
    ...RACKS_B.map((id, i) => rack(id, `B-0${i + 1}`, 120 + i * 120, 335)),
    n("crac1", "L1", "ups", ["CRAC-1", "CRAC-1"], ["항온항습기", "cooling unit"], 800, 200, { custom: "t-crac" }),
    n("crac2", "L1", "ups", ["CRAC-2", "CRAC-2"], ["예비 (N+1)", "spare (N+1)"], 800, 380, { custom: "t-crac" }),
    n("upsa", "L1", "ups", ["UPS-A", "UPS-A"], ["A 계통", "feed A"], 995, 130),
    n("upsb", "L1", "ups", ["UPS-B", "UPS-B"], ["B 계통", "feed B"], 995, 240),
    n("pdp", "L1", "ups", ["분전반", "Distribution panel"], ["A·B 계통", "feeds A & B"], 995, 350, { custom: "t-pdp" }),
    n("fire", "L1", "note", ["가스 소화 설비", "Gas suppression"], ["청정 소화약제", "clean agent"], 995, 530, { custom: "t-fire" }),
  ],
  edges: [
    ["upsa", "pdp", "power", ["A 계통", "feed A"]],
    ["upsb", "pdp", "power", ["B 계통", "feed B"]],
    ["pdp", "a5", "power", ["랙 PDU A·B", "rack PDUs A & B"]],
    ["pdp", "b5", "power", ["랙 PDU A·B", "rack PDUs A & B"]],
  ],
  links: [...at([...RACKS_A, ...RACKS_B, "crac1", "crac2", "fire"], "room"), ...at(["upsa", "upsb", "pdp"], "power")],
  scenarios: [
    {
      id: "s1",
      name: ["냉기 순환", "Cooling loop"],
      steps: [
        ["crac1", "cold", ["CRAC 이 냉기를 이중마루 아래로 보내 타공판으로 올림", "The CRAC pushes cold air under the raised floor and up through the perforated tiles"]],
        ["cold", "a3", ["랙 앞면으로 흡기", "Racks draw it in at the front"]],
        ["a3", "hota", ["뒷면으로 더운 공기 배출", "Hot air leaves at the back"]],
        ["hota", "crac1", ["천장 쪽으로 CRAC 에 돌아와 다시 냉각", "It returns to the CRAC along the ceiling and is cooled again"]],
      ],
    },
    {
      id: "s2",
      name: ["이중 전원 경로", "Dual power path"],
      steps: [
        ["upsa", "pdp", ["UPS-A → 분전반 A 계통", "UPS-A → panel, feed A"]],
        ["upsb", "pdp", ["UPS-B → 분전반 B 계통(따로 흐름)", "UPS-B → panel, feed B (separate)"]],
        ["pdp", "b5", ["랙 PDU A·B 로 — 장비 전원 공급 장치 두 개가 각각 다른 계통에", "To rack PDUs A and B — each device's two power supplies sit on different feeds"]],
      ],
    },
  ],
};

const DEFS = [THREE_TIER, DR_PAIR, RACK_42U, NET_SEPARATION, FIREWALL_HA, VMWARE_CLUSTER, BACKUP, SERVER_ROOM];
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
    ...(d.types ? { types: d.types.map((t) => ({ id: t.id, label: t.label[i], base: t.base, ...(t.glyph ? { glyph: t.glyph } : {}) })) } : {}),
  };
}
