// 웹판 정적 페이지 글 — 앱 페이지 아래 소개, 예제 페이지마다 다른 글(같은 틀에 이름만 바꾼 페이지를 찍어 내지 않는다).
// 화면 앱 문자열(i18n)과 따로 둔다: 검색에 걸리는 설명 본문이라 길고, 빌드 때만 쓴다.

export type SiteLang = "ko" | "en";

export interface AppCopy {
  title: string;
  desc: string;
  narrow: string;
  narrowLink: string;
  h1: string;
  lead: string;
  sections: { h: string; p?: string[]; li?: string[] }[];
  examplesH: string;
  houseLabel: string;
  houseTitle: string;
  houseDesc: string;
  footer: string;
  /** 바닥글 문의 링크 글자 — 메일 제목 "[Archyscape] <이 글자>" 로도 쓴다 */
  contact: string;
  langName: string;
  /** og:image 대체 글 */
  ogAlt: string;
}

export const APP_COPY: Record<SiteLang, AppCopy> = {
  ko: {
    title: "서버·네트워크 구성도 그리기 — 무료 온라인 인프라 다이어그램",
    desc: "서버 구성도·네트워크 구성도·랙 실장도를 설치·가입 없이 브라우저에서 그리는 무료 도구. 건물·장비·가상화·서비스를 레이어로 겹쳐 그리고 영향 분석, PNG·HTML 내보내기까지. 파일은 내 PC 밖으로 나가지 않습니다.",
    narrow: "편집은 PC 화면에 맞춰져 있어요. 폰에서는 아래 소개와 예제를 먼저 둘러보세요.",
    narrowLink: "소개·예제 보기 ↓",
    h1: "서버·네트워크 구성도 그리기 — 무료 온라인 인프라 다이어그램",
    lead: "서버 구성도를 그리다 보면 늘 같은 고민에 부딪힙니다. 랙 실장도, 네트워크 구성도, 가상화 배치도, 서비스 흐름도 — 같은 장비가 문서마다 따로 그려지고, 하나를 고치면 나머지는 금세 어긋납니다. Archyscape 는 이 그림들을 한 장에 레이어로 겹쳐 둡니다.",
    sections: [
      {
        h: "같은 자리, 다른 층",
        p: [
          "건물·공간, 인프라 장비, 가상화, 서비스·사용자를 각각 레이어로 그리되 모든 레이어가 같은 좌표를 씁니다. 서비스 카드를 그 서비스가 도는 VM 바로 위에, VM 을 그 VM 이 올라간 서버 바로 위에 놓는 식입니다.",
          "레이어 사이에는 \"이 위에서 돈다\"·\"이 안에 있다\"·\"이것을 쓴다\" 같은 관계를 잇습니다. 그래서 아래 장비가 멈추면 위에서 무엇이 함께 멈추는지 바로 보입니다.",
        ],
      },
      {
        h: "이렇게 씁니다",
        li: [
          "왼쪽 팔레트에서 라우터·스위치·서버·랙·VM·서비스를 끌어다 놓습니다. 구역이나 랙 안에 놓으면 자동으로 그 안에 들어갑니다.",
          "같은 레이어 안의 연결(네트워크·전원·스토리지·데이터)은 연결 도구(C)로, 레이어 사이 관계는 오른쪽 패널에서 잇습니다.",
          "분해도로 레이어를 비스듬히 펼쳐 보고, 요소를 골라 영향 분석을 누르면 위아래로 함께 영향받는 것이 빨갛게 표시됩니다.",
          "시나리오를 ● 기록해 두면 요청이 사용자 → 스위치 → 서버 → VM → 서비스로 흘러가는 길을 점으로 재생합니다.",
          "PNG(파워포인트 붙여넣기)·SVG·혼자 열리는 HTML 뷰어·Markdown·AI 에게 줄 요약으로 내보냅니다. 내보낼 때 IP 를 가릴 수도 있습니다.",
        ],
      },
      {
        h: "파일은 내 PC 에만",
        p: [
          "계정도 서버도 없습니다. 문서는 `.archyscape`(JSON) 파일 하나로, 크롬·엣지에서는 연 파일에 그대로 다시 저장하고 다른 브라우저에서는 내려받기로 저장합니다. 그린 내용은 이 페이지 밖으로 보내지 않습니다 — 구성도에 들어가는 IP·장비 정보를 생각하면 이게 먼저였습니다. 방문 수만 쿠키 없는 Cloudflare Web Analytics 로 셉니다.",
          "저장하지 않은 변경은 이 브라우저에 복구본으로 남아 실수로 탭을 닫아도 다시 꺼낼 수 있습니다.",
        ],
      },
      {
        h: "웹판과 데스크톱 앱",
        p: [
          "그리기·분석·흐름 재생·내보내기는 웹판에서 모두 됩니다. Windows 데스크톱 앱(Microsoft Store 준비 중)은 여기에 더해 카드에서 바로 SSH·RDP·VNC 를 열고, 랙을 상세 파일로 떼어 여러 파일을 잇고, 에이전트가 고친 파일을 다시 불러오는 일을 합니다.",
        ],
      },
    ],
    examplesH: "구성도 예시로 시작하기",
    houseLabel: "Ondol Works 의 다른 도구",
    houseTitle: "README.md — 브라우저 마크다운 뷰어",
    houseDesc: "구성도와 함께 쓰는 운영 문서·인수인계서를 설치 없이 열고 고칩니다.",
    footer: "Ondol Works — 곁에서 조용히 데우는 로컬 도구",
    contact: "문의",
    langName: "한국어",
    ogAlt: "Archyscape 편집 화면 — 서버·네트워크 구성도를 레이어로 겹쳐 그리기",
  },
  en: {
    title: "Server & Network Diagram Maker — Free Online Infrastructure Diagram Tool",
    desc: "Draw server, network and rack diagrams in your browser for free — no install, no sign-up. Stack equipment, VMs and services as layers, check impact, export PNG or HTML. Files stay on your PC.",
    narrow: "Editing is built for a desktop screen. On a phone, browse the overview and examples below first.",
    narrowLink: "Overview & examples ↓",
    h1: "Draw server and network diagrams online — free infrastructure diagram tool",
    lead: "Server diagrams tend to multiply: a rack elevation, a network map, a virtualization layout, a service flow — the same box drawn in four documents that drift apart the moment one changes. Archyscape keeps them on one canvas as stacked layers.",
    sections: [
      {
        h: "Same place, different layer",
        p: [
          "Space, equipment, virtualization and services each get a layer, and every layer shares the same coordinates. A service card sits right above the VM it runs on, and the VM right above its host.",
          "Between layers you draw relationships — runs on, located in, uses — so when something below stops, you can see what stops with it above.",
        ],
      },
      {
        h: "How it works",
        li: [
          "Drag routers, switches, servers, racks, VMs and services from the palette. Drop them inside a zone or rack and they belong to it.",
          "Connect things on the same layer (network, power, storage, data) with the connect tool (C); link layers from the side panel.",
          "Open the exploded view to fan the layers out, pick an element and run impact analysis to highlight everything affected above and below.",
          "Record a scenario and play back a request as a dot travelling user → switch → server → VM → service.",
          "Export PNG (paste into slides), SVG, a self-contained HTML viewer, Markdown or an AI-ready summary — optionally with IPs masked.",
        ],
      },
      {
        h: "Your files stay on your computer",
        p: [
          "No account, no server. A document is one `.archyscape` (JSON) file: in Chrome and Edge it saves back to the file you opened, elsewhere it downloads. Nothing you draw is sent anywhere — diagrams are full of IPs and asset details, so that came first. Visits are counted only with cookie-free Cloudflare Web Analytics.",
          "Unsaved changes are kept as a recovery copy in this browser, so closing the tab by accident isn't the end.",
        ],
      },
      {
        h: "Web and desktop",
        p: [
          "Drawing, analysis, flow playback and export all work on the web. The Windows desktop app (coming to the Microsoft Store) adds opening SSH, RDP and VNC straight from a card, splitting a rack into its own linked file, and reloading files an agent has edited.",
        ],
      },
    ],
    examplesH: "Start from a diagram example",
    houseLabel: "More from Ondol Works",
    houseTitle: "README.md — Markdown viewer in your browser",
    houseDesc: "Open and edit the runbooks and handover notes that go with your diagrams — nothing to install.",
    footer: "Ondol Works — small local tools that keep you warm",
    contact: "Contact",
    langName: "English",
    ogAlt: "The Archyscape editor — server and network diagrams drawn as stacked layers",
  },
};

export interface ExampleCopy {
  /** 검색 결과 제목(브랜드 접미사는 site.ts 가 붙인다) — 사람들이 검색창에 치는 말로 */
  title: string;
  /** meta description — 검색 결과 아래 두 줄 */
  desc: string;
  h1: string;
  lead: string;
  /** 그림 설명(이 예시에 무엇이 있는가) */
  paras: string[];
  /** 이 구성의 포인트 — 이 구성을 실제로 설계할 때 챙길 것(예시 설명이 아니라 인프라 지식) */
  points: string[];
  uses: string[];
}

export const EXAMPLE_COPY: Record<string, Record<SiteLang, ExampleCopy>> = {
  "three-tier": {
    ko: {
      title: "3계층 웹 구성도 — WEB·WAS·DB 시스템 구성도 예시",
      desc: "WEB·WAS·DB 3계층(3티어) 웹 서비스 시스템 구성도 예시. DMZ·내부망 분리, L4 로드밸런서, DB 이중화와 요청 흐름을 브라우저에서 바로 열어 고칠 수 있습니다.",
      h1: "3계층 웹 구성도 (WEB·WAS·DB)",
      lead: "웹 서버·WAS·DB 를 DMZ 와 내부망에 나눠 둔 가장 흔한 구성을 장비 레이어와 서비스 레이어로 겹쳐 그렸습니다.",
      paras: [
        "아래 레이어에는 인터넷 라우터, 방화벽, L4 로드밸런서와 WEB·WAS·DB 서버가, 위 레이어에는 그 위에서 도는 Nginx·주문 API·PostgreSQL 이 같은 자리에 놓여 있습니다. 서비스와 서버가 \"이 위에서 돈다\" 관계로 이어져 있어 DB-01 을 골라 영향 분석을 누르면 주문 DB 와 그것을 부르는 주문 API 까지 함께 표시됩니다.",
        "시나리오 \"고객 주문 요청\"을 재생하면 요청이 라우터 → 방화벽 → VIP → WEB-01 → Nginx → API → DB 로 흘러가고 대기 DB 로 복제되는 순서를 점으로 따라갈 수 있습니다. 제안서나 운영 인수인계 자료에 넣을 그림은 내보내기 › 이미지에서 PNG 로 복사하면 됩니다.",
      ],
      points: [
        "**계층마다 망을 나눕니다.** 인터넷에서 닿는 것은 DMZ 의 웹 서버(정적 파일·리버스 프록시)뿐이고 WAS 와 DB 는 내부망에 둡니다. 방화벽 규칙은 \"인터넷→웹 443\", \"웹→WAS 8080\", \"WAS→DB 5432\"처럼 바로 아래 계층으로만 엽니다. 웹에서 DB 로 곧장 가는 길이 있으면 계층을 나눈 의미가 없습니다.",
        "**같은 역할 서버는 두 대 이상, 앞에는 로드밸런서.** L4 가 헬스 체크로 죽은 서버를 분배에서 빼므로 한 대가 멈춰도 서비스는 이어집니다. 세션을 서버 메모리에 두면 분배가 바뀔 때 로그인이 풀리므로 세션은 공유 저장소(Redis 등)나 토큰으로 뺍니다.",
        "**DB 복제는 백업이 아닙니다.** 주·대기 스트리밍 복제는 장애 때 대기를 승격하기 위한 것이라, 실수로 지운 데이터도 그대로 복제됩니다. 시점별로 되돌릴 수 있는 백업을 따로 둡니다.",
        "**그림에 VIP·포트·복제 방향을 적어 둡니다.** 장애 대응 때 구성도만 보고 요청 경로를 따라갈 수 있어야 쓸모가 있습니다.",
      ],
      uses: ["웹 서비스 신규 구축 제안서의 시스템 구성도", "서버 교체·증설 전 영향 범위 확인", "운영 인수인계 때 요청 흐름 설명"],
    },
    en: {
      title: "3-Tier Web Architecture Diagram — Web, App & DB Example",
      desc: "A three-tier web architecture diagram example: web servers in the DMZ, app and database servers inside, L4 load balancer, DB replica and the request path. Open and edit it in your browser.",
      h1: "Three-tier web architecture diagram",
      lead: "The classic split — web servers in the DMZ, application and database servers inside — drawn as an equipment layer with the services stacked on top.",
      paras: [
        "The lower layer holds the internet router, firewall, L4 load balancer and the WEB, WAS and DB servers; the layer above holds Nginx, the order API and PostgreSQL in the same positions. Services are linked to their servers with \"runs on\", so selecting DB-01 and running impact analysis lights up the order database and the API that calls it.",
        "Play the \"Customer places an order\" scenario to follow a request from router to firewall, VIP, WEB-01, Nginx, the API and the database, then on to the standby replica. For a proposal or handover document, copy a PNG from Export › Image.",
      ],
      points: [
        "**One network segment per tier.** Only the web tier (static files, reverse proxy) is reachable from the internet, in the DMZ; app and database servers stay inside. Firewall rules open only the next tier down — internet→web 443, web→app 8080, app→DB 5432. If the web tier can reach the database directly, the tiers are just labels.",
        "**At least two of everything behind a load balancer.** Health checks pull a dead server out of rotation, so one failure doesn't take the service down. Keep sessions out of server memory (a shared store such as Redis, or tokens), or users get logged out whenever the balancer moves them.",
        "**A database replica is not a backup.** Streaming replication exists so you can promote the standby; an accidental delete is replicated just as faithfully. Keep point-in-time backups separately.",
        "**Write the VIP, ports and replication direction on the diagram.** During an incident, the diagram is only useful if you can trace the request path from it alone.",
      ],
      uses: ["System diagram for a new web service proposal", "Checking the blast radius before replacing a server", "Walking a new operator through the request path"],
    },
  },
  "dr-pair": {
    ko: {
      title: "DR 이중화 구성도 — 주센터·DR센터 재해복구 구성 예시",
      desc: "주 센터와 DR 센터를 나란히 둔 재해복구(DR) 이중화 구성도 예시. 스토리지 비동기 복제·DB 로그 복제·GSLB 전환 순서와 RPO·RTO 설계 포인트를 담았습니다.",
      h1: "DR 이중화 구성도",
      lead: "주 센터와 DR 센터를 나란히 두고 스토리지 복제·DB 로그 복제·GSLB 전환까지 한 장에 담은 재해 복구 구성입니다.",
      paras: [
        "공간 레이어에 서울 주 센터와 대전 DR 센터를, 장비 레이어에 양쪽의 방화벽·코어 스위치·AP/DB 서버·스토리지를 같은 모양으로 배치했습니다. 두 센터 사이 전용 회선과 스토리지 비동기 복제(RPO 15분)는 연결선 이름으로 적어 두어, 그림만 보고도 복구 시점 목표를 읽을 수 있습니다.",
        "\"주 센터 장애 → DR 전환\" 시나리오는 평시 복제에서 시작해 GSLB 가 DR 로 돌리고 대기 DB 가 승격되기까지를 순서대로 보여 줍니다. 모의 훈련 계획서나 감사 대응 자료에서 \"장애가 나면 무엇이 어떤 순서로 넘어가는가\"를 설명할 때 쓰기 좋습니다.",
      ],
      points: [
        "**RPO·RTO 부터 정합니다.** RPO(잃어도 되는 데이터의 시간 범위)가 복제 방식을, RTO(되살리기까지 허용 시간)가 DR 센터의 대기 수준을 정합니다. 동기 복제는 RPO 가 0 에 가깝지만 거리가 멀수록 쓰기 지연이 늘어 보통 수십 km 안에서 쓰고, 서울–대전처럼 먼 거리는 비동기 복제로 RPO 를 분 단위로 잡습니다.",
        "**대기 수준을 고릅니다.** 핫 사이트(상시 가동)·웜 사이트(장비는 있고 기동이 필요)·콜드 사이트(공간·회선만). 이 예시는 장비를 미리 두고 데이터만 복제하는 웜 대기에 가깝습니다.",
        "**전환은 DNS TTL 만큼 늦습니다.** GSLB/DNS 로 돌리면 클라이언트 캐시가 풀릴 때까지 옛 주소로 가므로 TTL 을 짧게(수십 초) 둡니다. 전환 결정은 자동보다 사람 승인으로 두는 경우가 많습니다 — 회선만 끊겼을 때 양쪽이 동시에 운영되는 split-brain 을 막기 위해서입니다.",
        "**되돌아오기(failback)까지 훈련합니다.** DR 에서 쌓인 데이터를 주 센터로 되돌려 복제하는 절차가 없으면 전환은 한 번뿐입니다. 연 1회 이상 모의 훈련으로 실제 RTO 를 잽니다.",
      ],
      uses: ["DR 모의 훈련 계획서·결과 보고서", "ISMS·감사 대응용 이중화 구성 설명", "센터 이전·회선 증설 검토"],
    },
    en: {
      title: "Disaster Recovery (DR) Architecture Diagram Example",
      desc: "A disaster recovery architecture diagram example with a primary and a DR site: async storage replication, database log shipping, GSLB failover, plus how to size RPO and RTO.",
      h1: "Disaster recovery (DR) architecture diagram",
      lead: "A primary site and a DR site side by side, with storage replication, database log shipping and the GSLB failover on one canvas.",
      paras: [
        "The site layer holds the primary site in Seoul and the DR site in Daejeon; the equipment layer mirrors firewalls, core switches, app and DB servers and storage on both sides. The leased line and the async storage replication (RPO 15 minutes) are written on the connections themselves, so the recovery point objective is readable straight off the picture.",
        "The \"Primary fails → switch to DR\" scenario steps from normal replication to GSLB failing over and the standby database being promoted. It is a handy way to explain, in a drill plan or an audit, what moves where and in which order when the primary goes down.",
      ],
      points: [
        "**Start from RPO and RTO.** RPO (how much data you can afford to lose) picks the replication method; RTO (how long you can be down) picks how ready the DR site must be. Synchronous replication gets RPO close to zero but adds write latency with distance, so it is usually kept within tens of kilometres; longer distances use asynchronous replication with an RPO in minutes.",
        "**Choose a readiness level.** Hot site (running all the time), warm site (hardware in place, needs starting) or cold site (space and lines only). This example is close to a warm standby: equipment ready, data replicated.",
        "**DNS failover is as slow as the TTL.** Clients keep the old address until their cache expires, so keep the TTL short (tens of seconds). Many teams keep the failover decision manual, to avoid split-brain — both sites running at once when only the link between them broke.",
        "**Drill the failback too.** Without a way to replicate DR-side changes back to the primary, you can only fail over once. Run a drill at least yearly and measure the real RTO.",
      ],
      uses: ["DR drill plans and post-drill reports", "Explaining redundancy for audits and certifications", "Planning a site move or a bigger link"],
    },
  },
  "rack-42u": {
    ko: {
      title: "42U 랙 실장도 양식 — 서버랙 실장도 예시",
      desc: "42U 서버랙 실장도 양식·예시. ToR 스위치·방화벽·서버·스토리지·UPS 를 U 위치와 IP 까지 적고, 빈 U·전원 계통을 한눈에 봅니다. 브라우저에서 바로 고쳐 쓰세요.",
      h1: "42U 랙 실장도 양식",
      lead: "랙 하나에 ToR 스위치·방화벽·관리 스위치·DB/APP 서버·스토리지·UPS 를 U 위치까지 적어 넣은 실장도 예시입니다.",
      paras: [
        "랙은 높이(42U)를 가진 그룹이고, 안에 넣은 장비마다 차지하는 U 위치를 적을 수 있습니다. 랙을 고르면 오른쪽 패널에 정면도가 나와 빈 자리와 겹친 자리를 바로 볼 수 있고, 장비를 새로 넣으면 아래에서부터 빈 U 를 찾아 줍니다.",
        "서버 카드 아래에는 IP 속성이 고정 표시되어 있어 실장도와 IP 대장을 따로 들고 다닐 필요가 없습니다. 내보낼 때 \"IP 숨기기\"를 켜면 외부에 보낼 그림에서는 주소만 가려집니다. 엑셀 자산 대장이 있다면 CSV 로 저장해 파일 ▾ › CSV 가져오기로 한 번에 불러올 수도 있습니다.",
      ],
      points: [
        "**무거운 것은 아래, 네트워크는 위.** UPS·스토리지처럼 무거운 장비를 아래 U 에 두어 무게 중심을 낮추고, ToR 스위치는 맨 위에 두어 서버까지 케이블을 짧게 합니다.",
        "**1U 는 44.45mm(1.75인치)입니다.** 42U 랙의 장착 높이는 약 1.87m. 장비는 앞에서 빨아들여 뒤로 내보내므로 앞면을 냉복도로 향하게 하고, 빈 U 에는 블랭크 패널을 끼워 뒤쪽 더운 공기가 앞으로 돌아오지 않게 합니다.",
        "**전원은 A·B 두 계통으로.** 전원 공급 장치(PSU)가 두 개인 장비는 서로 다른 랙 PDU 에 꽂고, 한 계통이 죽어도 남은 쪽이 랙 전체를 감당하도록 각 PDU 를 정격의 절반 이하로 씁니다.",
        "**U 보다 전력이 먼저 찹니다.** 증설 전에는 빈 U 와 함께 랙당 전력(kW)·발열 여유를 봅니다. 실장도에 장비명·U 위치·IP·관리 포트(iDRAC/IPMI)를 함께 적어 두면 현장 실사와 자산 대장을 맞추기 쉽습니다.",
      ],
      uses: ["전산실 실사·랙 실장 현황 정리", "신규 장비 입고 전 빈 U·전원 확인", "자산 대장(CSV)과 실제 배치 맞추기"],
    },
    en: {
      title: "42U Rack Elevation Diagram Template — Server Rack Layout Example",
      desc: "A 42U server rack elevation diagram template: ToR switches, firewall, servers, storage and UPS with their U positions and IPs, free U and power feeds at a glance. Edit it in your browser.",
      h1: "42U rack elevation diagram template",
      lead: "One rack with ToR switches, a firewall, a management switch, DB and app servers, storage and a UPS — each placed at its U position.",
      paras: [
        "A rack is a group with a height (42U), and every device inside can carry the U slots it occupies. Select the rack and the side panel shows a front view with free and overlapping slots; new devices are dropped into the lowest free U automatically.",
        "Server cards pin their IP attribute underneath, so the rack elevation and the IP list stay in one place. Turn on \"Hide IPs\" when exporting and only the addresses are masked in the picture you send out. If your asset register lives in Excel, save it as CSV and bring it in with File ▾ › Import CSV.",
      ],
      points: [
        "**Heavy at the bottom, network at the top.** Put heavy gear such as the UPS and storage in the lowest U to keep the centre of gravity low, and the ToR switches at the top to keep server cabling short.",
        "**1U is 44.45 mm (1.75 in).** A 42U rack gives about 1.87 m of mounting height. Equipment breathes in at the front and out at the back, so face the fronts to the cold aisle and fill empty U with blanking panels so hot exhaust can't loop back to the front.",
        "**Two power feeds, A and B.** Plug dual-PSU devices into different rack PDUs, and keep each PDU under half its rating so either one can carry the whole rack if the other feed fails.",
        "**Power runs out before U does.** Before adding hardware, check the rack's power (kW) and heat headroom as well as free U. Recording name, U position, IP and management port (iDRAC/IPMI) on the elevation makes audits against the asset register painless.",
      ],
      uses: ["Documenting a server room walk-through", "Checking free U and power before new hardware arrives", "Reconciling the asset register (CSV) with what's actually racked"],
    },
  },
  "net-separation": {
    ko: {
      title: "망분리 구성도 예시 — 업무망·인터넷망, VDI·망연계",
      desc: "논리적 망분리 구성도 예시. 업무망과 인터넷망을 나누고 인터넷은 VDI 로만, 자료는 망연계 서버로만 오가게 한 구성과 점검 포인트를 레이어별로 봅니다.",
      h1: "망분리 구성도 예시",
      lead: "업무망과 인터넷망을 나누고 인터넷은 VDI 로만, 자료는 망연계 서버로만 오가게 한 논리적 망분리 구성입니다.",
      paras: [
        "공간 레이어에 업무망·인터넷망 구역을, 장비 레이어에 각 망의 스위치·방화벽과 두 망 사이의 망연계 서버를, 가상화 레이어에 인터넷 VDI 풀을, 맨 위에 임직원과 그룹웨어·외부 웹사이트·자료 반출입 승인을 올렸습니다. 업무 PC 는 인터넷이 막혀 있고, 임직원은 VDI 화면으로만 바깥을 봅니다.",
        "\"인터넷 자료를 업무망으로\" 시나리오는 VDI 에서 내려받은 파일이 반입 신청·승인을 거쳐 망연계 서버를 지나 업무 PC 에 닿기까지를 보여 줍니다. 망분리 점검이나 보안 교육에서 \"자료는 어디로만 들어올 수 있는가\"를 설명할 때 그대로 쓸 수 있습니다.",
      ],
      points: [
        "**물리적 망분리와 논리적 망분리.** 물리적 방식은 PC·네트워크를 두 벌 두어 완전히 나누고, 논리적 방식은 한 PC 에서 VDI(서버 기반 가상 데스크톱)나 PC 가상화로 인터넷 영역을 따로 띄웁니다. 이 예시는 업무 PC 는 인터넷 차단, 인터넷은 VDI 로만 쓰는 논리적 방식입니다.",
        "**두 망을 잇는 길은 망연계 하나뿐이어야 합니다.** 파일은 망연계 솔루션을 거쳐 승인·검사(악성코드·개인정보) 뒤에만 넘어가고 기록이 남습니다. 방화벽에 업무망↔인터넷망 직접 통신 규칙이 하나라도 있으면 망분리가 아닙니다.",
        "**VDI 는 화면만 오가게.** 클립보드 복사·드라이브 연결·프린터 공유는 정책으로 막고, 파일이 필요하면 망연계로 보냅니다.",
        "**적용 기준은 소관 지침을 봅니다.** 공공기관·금융회사 등은 관련 지침·규정으로 망분리 의무를 지고, 최근에는 업무 중요도에 따라 보안 수준을 나눠 적용하는 방향(다층 보안 체계)으로 바뀌고 있습니다.",
      ],
      uses: ["망분리 의무 점검·보안 감사 자료", "VDI 도입·확장 검토", "임직원 보안 교육용 자료 반출입 절차 설명"],
    },
    en: {
      title: "Network Segregation Diagram Example — VDI & Cross-Domain Transfer",
      desc: "A network segregation (separation) diagram example: business and internet networks kept apart, internet only through VDI, files only through a cross-domain transfer server — with the points auditors check.",
      h1: "Network segregation diagram example",
      lead: "A business network and an internet network kept apart: the internet only through VDI, files only through a cross-domain transfer server.",
      paras: [
        "The site layer marks the business and internet zones; the equipment layer holds each side's switches and firewalls plus the cross-domain server between them; the virtualization layer holds the internet VDI pool; and the top layer shows employees, groupware, outside websites and the transfer approval. Work PCs have no internet — employees see the outside world only as a VDI screen.",
        "The \"Bringing an internet file inside\" scenario follows a file downloaded in VDI through the transfer request and approval, across the cross-domain server and onto a work PC. It is a ready-made picture for a separation audit or security training on where files are allowed to come in.",
      ],
      points: [
        "**Physical or logical separation.** Physical separation gives each user two PCs on two networks; logical separation runs the internet side in VDI (server-hosted virtual desktops) or PC virtualization on one machine. This example is logical: work PCs have no internet, and the internet is used only through VDI.",
        "**One path between the networks, and only one.** Files cross through the cross-domain transfer solution, after approval and inspection (malware, personal data), and every transfer is logged. A single firewall rule allowing business↔internet traffic directly means the networks are not separated.",
        "**VDI carries pixels, not files.** Block clipboard, drive mapping and printer redirection by policy; files that must cross go through the transfer server.",
        "**Check the rules that apply to you.** Public bodies and financial institutions are often required to separate networks by regulation, and recent guidance is moving toward tiered, risk-based security levels rather than one blanket rule.",
      ],
      uses: ["Network separation compliance checks and audits", "Planning a VDI rollout", "Security training on the file transfer procedure"],
    },
  },
  "firewall-ha": {
    ko: {
      title: "방화벽 이중화(HA) 구성도 — Active-Standby 구성 예시",
      desc: "방화벽 이중화(HA) 구성도 예시. Active-Standby 방화벽 두 대, HA 링크(하트비트·세션 동기화), 외부·코어 스위치 이중화와 장애 시 VIP 전환 순서를 담았습니다.",
      h1: "방화벽 이중화(HA) 구성도",
      lead: "방화벽 두 대를 Active-Standby 로 묶고 앞뒤 스위치까지 이중화한 구성입니다. 장애가 나면 Standby 가 VIP 를 넘겨받는 순서를 따라가 볼 수 있습니다.",
      paras: [
        "망 구간 레이어에 외부(Untrust)·HA 쌍·내부(Trust)·DMZ 구역을, 장비 레이어에 ISP 라우터 두 대, 외부 스위치 A·B, FW-A(Active)·FW-B(Standby), 코어 스위치 A·B, DMZ 스위치와 공개 웹 서버를 놓았습니다. 두 방화벽 사이의 HA 링크는 연결선 이름에 하트비트·세션 동기화라고 적어 두었습니다.",
        "트래픽 레이어의 외부 VIP 는 지금 Active 인 FW-A 위에서 돈다고 이어져 있어, FW-A 를 골라 영향 분석을 누르면 VIP 와 그 뒤의 회사 홈페이지까지 함께 표시됩니다. \"Active 장애 → Standby 전환\" 시나리오는 세션 동기화부터 FW-B 의 VIP 인수까지를 차례로 보여 줍니다.",
      ],
      points: [
        "**Active-Standby 가 기본입니다.** 한 대가 모든 트래픽을 처리하고 다른 한 대는 세션만 동기화하며 기다립니다. 경로가 하나라 비대칭 라우팅 문제가 없고 장애 분석도 쉽습니다. Active-Active 는 두 대가 나눠 처리하지만 한 대가 죽으면 남은 한 대가 전부를 받아야 하므로, 평소 각각 50% 아래로 써야 이중화가 의미가 있습니다.",
        "**HA 링크는 전용 포트로 직결하고 가능하면 두 가닥으로.** 하트비트가 끊겼는데 두 장비가 모두 살아 있으면 둘 다 Active 가 되는 split-brain 이 생깁니다.",
        "**장비만이 아니라 링크도 감시합니다.** 인터페이스·업링크 감시를 켜 두어야 스위치 포트 하나만 죽었을 때도 전환됩니다.",
        "**전환 = VIP·가상 MAC 인수 + GARP.** Standby 가 VIP 와 가상 MAC 을 넘겨받고 GARP 로 주변 스위치의 MAC 표를 갱신합니다. 세션 동기화가 돼 있으면 기존 TCP 연결이 끊기지 않습니다.",
        "**앞뒤 스위치까지 두 대여야 SPOF 가 사라집니다.** 방화벽만 두 대이고 스위치가 한 대면 그 스위치가 단일 장애점입니다. 펌웨어 업그레이드는 Standby 먼저 → 전환 → 나머지 순서로 하면 거의 끊김 없이 할 수 있습니다.",
      ],
      uses: ["방화벽 교체·이중화 구축 제안서", "보안 장비 장애 대응 절차서", "펌웨어 업그레이드 작업 계획 설명"],
    },
    en: {
      title: "Firewall High Availability (HA) Diagram — Active/Standby Example",
      desc: "A firewall HA diagram example: two firewalls in active/standby, an HA link for heartbeat and session sync, redundant outside and core switches, and the VIP failover sequence.",
      h1: "Firewall high availability (HA) diagram",
      lead: "Two firewalls paired as active/standby, with redundant switches on both sides. Follow the steps as the standby takes over the VIP when the active unit fails.",
      paras: [
        "The zone layer marks the outside (untrust), HA pair, inside (trust) and DMZ areas. The equipment layer has two ISP routers, outside switches A and B, FW-A (active) and FW-B (standby), core switches A and B, a DMZ switch and a public web server. The HA link between the firewalls is labelled heartbeat and session sync.",
        "On the traffic layer, the outside VIP is linked as running on FW-A, the current active unit — select FW-A and run impact analysis to see the VIP and the website behind it light up. The \"Active fails → standby takes over\" scenario walks from session sync to FW-B taking the VIP.",
      ],
      points: [
        "**Active/standby is the default.** One unit carries all traffic while the other waits with synced sessions. One path means no asymmetric routing and simpler troubleshooting. Active/active shares the load, but when one unit dies the survivor takes everything — so each must stay under 50% in normal operation for the pair to be real redundancy.",
        "**A dedicated, direct HA link — two of them if you can.** If the heartbeat drops while both units are alive, both become active: split-brain.",
        "**Monitor links, not just the box.** Turn on interface and uplink monitoring so a single dead switch port also triggers failover.",
        "**Failover = taking the VIP and virtual MAC, then GARP.** The standby claims the VIP and virtual MAC and sends gratuitous ARP so neighbouring switches update their MAC tables. With session sync, existing TCP connections survive.",
        "**Redundant switches on both sides, or you still have a SPOF.** Two firewalls behind one switch just moves the single point of failure. Upgrade firmware standby first, fail over, then the other unit, for a near-hitless upgrade.",
      ],
      uses: ["Proposals for firewall replacement or HA builds", "Security appliance incident runbooks", "Planning a firmware upgrade window"],
    },
  },
  "vmware-cluster": {
    ko: {
      title: "VMware 클러스터 구성도 — vSphere HA·vMotion 구성 예시",
      desc: "VMware vSphere 클러스터 구성도 예시. ESXi 호스트 4대, 공유 스토리지와 SAN 이중 패브릭, 분산 스위치(vDS), HA 재시작·vMotion 흐름을 물리·가상·서비스 레이어로 그렸습니다.",
      h1: "VMware 클러스터 구성도",
      lead: "ESXi 호스트 네 대와 공유 스토리지 위에 vSphere 클러스터를 올리고, 그 위에서 도는 업무 서비스까지 세 층으로 겹쳐 그린 가상화 구성입니다.",
      paras: [
        "물리 장비 레이어에 ToR 스위치 A·B, ESXi-01~04, SAN 스위치 A·B(FC 패브릭 두 개)와 공유 스토리지를, vSphere 클러스터 레이어에 vCenter·WEB·WAS·DB VM 과 분산 스위치(vDS), 데이터스토어를, 맨 위에 업무 포털·API·DB 를 놓았습니다. VM 은 각자 올라간 호스트와, 데이터스토어는 스토리지와 이어져 있습니다.",
        "ESXi-03 을 골라 영향 분석을 누르면 WAS-VM 과 그 위의 업무 API 가 함께 표시됩니다. \"호스트 장애 → vSphere HA 재시작\" 시나리오는 장애 판정부터 다른 호스트에서 VM 이 다시 뜨기까지를, \"유지보수\" 시나리오는 vMotion 으로 호스트를 비우는 순서를 보여 줍니다.",
      ],
      points: [
        "**vSphere HA 는 '재시작'입니다.** 장애 호스트의 VM 을 다른 호스트에서 다시 부팅하므로 그 시간만큼 서비스가 멈춥니다. 끊김이 없어야 한다면 FT(Fault Tolerance)나 애플리케이션 단 이중화를 씁니다.",
        "**N+1 여유를 비워 둡니다.** 호스트 4대라면 한 대가 빠져도 나머지 3대가 모든 VM 을 올릴 수 있게 CPU·메모리의 25% 를 남깁니다. HA 승인 제어(Admission Control)가 이 여유를 지켜 줍니다.",
        "**공유 스토리지가 전제입니다.** HA·vMotion 은 모든 호스트가 같은 데이터스토어를 봐야 동작합니다(SAN·NAS·vSAN). SAN 은 패브릭 A·B 두 개에 멀티패스로 이어 경로 하나가 죽어도 버티게 합니다.",
        "**트래픽을 나눕니다.** 관리·vMotion·스토리지(iSCSI/NFS)·VM 트래픽을 VLAN 이나 포트로 분리하고, 호스트마다 업링크를 두 스위치에 나눠 꽂습니다. 분산 스위치(vDS)를 쓰면 포트 그룹 설정을 한 곳에서 맞출 수 있습니다.",
        "**vCenter 가 멈춰도 HA 는 돕니다.** HA 는 호스트들끼리 동작하지만 DRS·vMotion 은 vCenter 가 있어야 합니다. DRS 는 부하에 따라 VM 을 vMotion 으로 옮기고, 유지보수 모드로 호스트를 비울 때도 씁니다.",
      ],
      uses: ["가상화 도입·증설 제안서", "호스트 장애·유지보수 영향 범위 확인", "인프라 인수인계 문서의 가상화 구성 설명"],
    },
    en: {
      title: "VMware Cluster Diagram — vSphere HA & vMotion Example",
      desc: "A VMware vSphere cluster diagram example: four ESXi hosts, shared storage on dual SAN fabrics, a distributed switch, HA restart and vMotion — drawn as physical, virtual and service layers.",
      h1: "VMware cluster diagram",
      lead: "A vSphere cluster on four ESXi hosts and shared storage, with the business services that run on it — three layers stacked on one canvas.",
      paras: [
        "The physical layer has ToR switches A and B, ESXi-01 to 04, SAN switches A and B (two FC fabrics) and the shared storage. The vSphere layer holds vCenter, the WEB, WAS and DB VMs, a distributed switch (vDS) and the datastore; the top layer holds the portal, API and database. Each VM is linked to its host and the datastore to the storage array.",
        "Select ESXi-03 and run impact analysis to see WAS-VM and the API on top of it. The \"Host fails → vSphere HA restart\" scenario goes from failure detection to the VM booting elsewhere; the \"Maintenance\" scenario empties a host with vMotion.",
      ],
      points: [
        "**vSphere HA restarts, it doesn't keep running.** VMs from a failed host are booted again on another host, so the service is down for the boot time. If you can't afford that gap, use Fault Tolerance or redundancy in the application itself.",
        "**Keep N+1 headroom.** With four hosts, leave 25% of CPU and memory free so three hosts can run every VM. HA admission control enforces that reserve.",
        "**Shared storage is a prerequisite.** HA and vMotion need every host to see the same datastore (SAN, NAS or vSAN). On a SAN, use two fabrics with multipathing so one path can fail.",
        "**Separate the traffic.** Split management, vMotion, storage (iSCSI/NFS) and VM traffic by VLAN or port, and cable each host to both switches. A distributed switch (vDS) keeps port group settings consistent from one place.",
        "**HA works without vCenter; DRS and vMotion don't.** HA runs among the hosts themselves. DRS uses vMotion to balance load and to empty a host entering maintenance mode — both need vCenter up.",
      ],
      uses: ["Virtualization rollout and expansion proposals", "Checking the impact of a host failure or maintenance", "Explaining the virtual layer in an infrastructure handover"],
    },
  },
  backup: {
    ko: {
      title: "백업 구성도 — 3-2-1 백업·소산 구성 예시",
      desc: "백업 구성도 예시. 백업 전용망·백업 서버·디스크와 테이프·원격지 소산까지 3-2-1 백업 규칙을 따르는 구성과 DB 복구 흐름, 백업 설계 포인트를 담았습니다.",
      h1: "백업 구성도 (3-2-1 백업)",
      lead: "운영 서버를 백업 전용망으로 받아 디스크에 1차, 테이프에 2차, 원격지에 소산 보관하는 3-2-1 백업 구성입니다. DB 를 특정 시각으로 되돌리는 복구 흐름도 함께 담았습니다.",
      paras: [
        "장소 레이어에 주 전산실과 소산 보관(원격지)을, 장비 레이어에 DB·파일 서버·가상화 호스트, 백업 스위치(백업 전용망), 백업 서버, 디스크 백업 저장소, 테이프 라이브러리, 원격지 저장소와 테이프 금고를 놓았습니다. 위 레이어에는 대상별 백업 작업과 일정, 백업 카탈로그, 담당자가 있습니다.",
        "\"3-2-1 백업 한 바퀴\" 시나리오는 야간 백업이 디스크 → 테이프 → 원격지로 퍼지는 순서를, \"DB 복구\" 시나리오는 카탈로그에서 시점을 골라 DB 서버에 복원하기까지를 보여 줍니다. 백업 정책서나 감사 자료에 \"사본이 어디에 몇 개 있는가\"를 그림으로 보여 줄 때 쓰기 좋습니다.",
      ],
      points: [
        "**3-2-1 규칙.** 데이터 사본 3개(원본 포함), 서로 다른 매체 2종, 그중 1개는 다른 장소. 랜섬웨어 이후로는 사본 하나를 불변(immutable)이나 오프라인으로 두고 복구 시험 오류 0 을 확인하는 3-2-1-1-0 도 많이 씁니다.",
        "**복제·RAID·스냅숏은 백업이 아닙니다.** 삭제나 암호화도 그대로 따라옵니다. 시점별로 되돌릴 수 있는 백업 세대와 보존 기간이 따로 있어야 합니다.",
        "**전체·증분·차등을 섞습니다.** 주 1회 전체 + 매일 증분이 흔합니다. 증분은 빠르지만 복구할 때 마지막 전체부터 모든 증분이 필요합니다. DB 는 전체 백업에 트랜잭션 로그 백업을 더해 특정 시각 복구(PITR)를 합니다.",
        "**백업망과 백업 계정을 떼어 둡니다.** 백업 트래픽을 업무망과 나누면 백업 시간에도 서비스가 느려지지 않고, 백업 서버를 업무 도메인과 분리하면 계정이 털려도 백업까지 지워지지 않습니다.",
        "**복구 훈련이 진짜 검증입니다.** 백업 성공 로그가 복구를 보장하지 않습니다. 분기마다 실제로 복원해 보고 걸린 시간(RTO)을 기록합니다.",
      ],
      uses: ["백업 정책서·백업 구성 현황 문서", "랜섬웨어 대비 점검·감사 자료", "백업 솔루션 교체·증설 검토"],
    },
    en: {
      title: "Backup Architecture Diagram — 3-2-1 Backup Example",
      desc: "A backup architecture diagram example following the 3-2-1 rule: a dedicated backup network, backup server, disk and tape copies and an off-site immutable copy, plus the database restore path.",
      h1: "Backup architecture diagram (3-2-1)",
      lead: "Production servers backed up over a dedicated network to disk first, tape second and an off-site copy third — the 3-2-1 rule, with a point-in-time database restore alongside.",
      paras: [
        "The location layer has the main server room and an off-site location. The equipment layer has DB and file servers, a virtualization host, a backup switch (dedicated backup network), the backup server, a disk backup target, a tape library, a remote target and a tape vault. The top layer holds the backup jobs with their schedules, the backup catalog and the operator.",
        "The \"One round of 3-2-1 backup\" scenario follows a nightly backup from disk to tape to the remote site; \"Restoring the DB\" goes from picking a restore point in the catalog to the data landing back on the DB server. It is a clear picture for a backup policy or an audit asking how many copies exist and where.",
      ],
      points: [
        "**The 3-2-1 rule.** Three copies of the data (including the original), on two different kinds of media, one of them off-site. Since ransomware, many use 3-2-1-1-0: one copy immutable or offline, and zero errors in restore tests.",
        "**Replication, RAID and snapshots are not backups.** Deletes and encryption follow along. You need separate backup generations you can roll back to, with a retention period.",
        "**Mix full, incremental and differential.** Weekly full plus daily incrementals is common. Incrementals are quick, but a restore needs the last full plus every incremental since. Databases add transaction log backups to the full backup for point-in-time recovery.",
        "**Separate the backup network and backup accounts.** A dedicated backup network keeps services fast during the backup window, and keeping the backup server out of the production domain means a stolen admin account can't wipe the backups too.",
        "**A restore drill is the real test.** A green backup log doesn't prove you can restore. Restore for real every quarter and record how long it took (RTO).",
      ],
      uses: ["Backup policy and backup inventory documents", "Ransomware readiness reviews and audits", "Evaluating a backup product replacement or expansion"],
    },
  },
  "server-room": {
    ko: {
      title: "전산실(서버실) 배치도 — 랙·항온항습기·UPS 배치 예시",
      desc: "전산실·서버실 배치도 예시. 냉복도·열복도 랙 배열, 항온항습기(CRAC) N+1, UPS A·B 이중 전원, 분전반, 가스 소화 설비 배치와 설계 기준을 평면도로 담았습니다.",
      h1: "전산실(서버실) 배치도",
      lead: "랙 두 줄을 냉복도·열복도로 마주 세우고 항온항습기·UPS·분전반·소화 설비를 함께 놓은 전산실 평면 배치입니다. 냉기와 전원이 어떤 길로 흐르는지도 재생해 볼 수 있습니다.",
      paras: [
        "평면 레이어에 이중마루 전산실과 열복도 A·냉복도·열복도 B, UPS·배전실, 출입구·반입 통로를, 랙·설비 레이어에 A·B 두 줄의 42U 랙 열 대, 항온항습기 CRAC-1·2, UPS-A·B, 분전반, 가스 소화 설비를 놓았습니다. 항온항습기·분전반·소화 설비는 기본 팔레트에 없는 종류라 '내 개체'로 만들어 두었습니다.",
        "\"냉기 순환\" 시나리오는 CRAC 의 냉기가 이중마루 아래 → 냉복도 → 랙 앞면 → 열복도 → 천장을 거쳐 돌아오는 길을, \"이중 전원 경로\" 시나리오는 UPS 두 계통이 분전반을 지나 랙 PDU 로 따로 들어가는 길을 보여 줍니다. 랙을 고르면 오른쪽 패널에 정면도가 나와, 같은 파일에서 랙 실장도까지 이어 그릴 수 있습니다.",
      ],
      points: [
        "**냉복도·열복도 배열.** 랙 앞면끼리 마주 보게 줄을 세워 냉복도를, 뒷면끼리 마주 보게 열복도를 만듭니다. 냉기는 이중마루 아래로 보내 냉복도 타공판으로 올리고, 더운 공기는 천장 쪽으로 항온항습기에 돌아갑니다. 냉복도 위와 양끝을 막는 컨테인먼트를 하면 냉기와 더운 공기가 덜 섞여 냉방 효율이 좋아집니다.",
        "**온도는 랙 앞면 흡기에서 잽니다.** ASHRAE 권장 범위는 흡기 18–27℃입니다. 방 전체 평균이 아니라 랙 앞면, 특히 맨 위 U 에서 재야 뜨거운 자리를 찾습니다.",
        "**항온항습기는 N+1.** 한 대를 멈춰도 남은 장비로 전체 발열을 감당하도록 한 대를 더 둡니다. 정기 점검 때도 이 여유가 있어야 냉방을 끄지 않습니다.",
        "**전원은 A·B 끝까지 따로.** UPS-A/B → 분전반 → 랙 PDU A/B → 장비의 두 전원 공급 장치. 발전기가 있다면 UPS 는 발전기가 기동해 안정될 때까지 버틸 시간(보통 10–15분 안팎)으로 잡습니다.",
        "**통로와 안전 설비.** 냉복도는 타공판 두 장 폭(약 1.2m)이 흔하고, 랙 앞뒤로 장비를 레일째 빼낼 공간을 둡니다. 소화는 물 대신 청정 소화약제(가스)로 하고, 누수 감지·온습도 센서·출입 통제·CCTV 위치도 배치도에 함께 적습니다.",
      ],
      uses: ["전산실 신축·이전 설계 검토", "냉방·전력 증설 계획", "전산실 실사·감사 대응용 배치 현황"],
    },
    en: {
      title: "Server Room Layout Diagram — Racks, CRAC & UPS Example",
      desc: "A server room (data center) layout diagram example: hot and cold aisle rack rows, N+1 CRAC units, dual UPS A/B power, distribution panel and gas fire suppression on one floor plan.",
      h1: "Server room layout diagram",
      lead: "Two rows of racks facing each other across hot and cold aisles, with cooling units, UPS, power panel and fire suppression on the same floor plan — and playback of how cold air and power travel.",
      paras: [
        "The floor plan layer has a raised-floor server room with hot aisle A, a cold aisle, hot aisle B, a UPS and power room and the entrance. The racks and facilities layer holds ten 42U racks in rows A and B, CRAC-1 and CRAC-2, UPS-A and UPS-B, a distribution panel and gas fire suppression. The cooling unit, panel and suppression system aren't in the default palette, so they are defined as custom element types.",
        "The \"Cooling loop\" scenario follows cold air from the CRAC under the floor, up into the cold aisle, through the rack fronts, out to the hot aisle and back along the ceiling. \"Dual power path\" shows the two UPS feeds running separately through the panel to the rack PDUs. Select a rack and the side panel shows its front view, so the rack elevation can be drawn in the same file.",
      ],
      points: [
        "**Hot aisle / cold aisle.** Face rack fronts toward each other to form a cold aisle, and backs toward each other for a hot aisle. Cold air is pushed under the raised floor and up through perforated tiles in the cold aisle; hot air returns to the cooling units along the ceiling. Containing the cold aisle (roof and end doors) stops the two from mixing and improves cooling efficiency.",
        "**Measure temperature at the rack inlet.** The ASHRAE recommended inlet range is 18–27 °C (64–81 °F). Measure at rack fronts, especially the top U, not as a room average, to find hot spots.",
        "**Cooling units at N+1.** Add one more unit than the heat load needs, so one can fail or be serviced without losing cooling.",
        "**Keep A and B power separate all the way.** UPS A/B → distribution panel → rack PDU A/B → the device's two power supplies. With a generator, size UPS runtime to cover generator start-up and transfer (typically around 10–15 minutes).",
        "**Aisles and safety.** A cold aisle two floor tiles wide (about 1.2 m) is common, with room in front of and behind racks to slide equipment out on its rails. Use a clean-agent gas system rather than water sprinklers, and mark leak detection, temperature/humidity sensors, access control and CCTV on the layout too.",
      ],
      uses: ["Designing a new server room or a move", "Planning cooling and power expansion", "Server room audits and walk-throughs"],
    },
  },
};

export const EXAMPLE_UI: Record<SiteLang, { open: string; points: string; layers: string; flow: string; uses: string; back: string; others: string; preview: string; appLink: string; crumb: string }> = {
  ko: { open: "이 예시로 시작", points: "이 구성의 포인트", layers: "레이어별 구성", flow: "흐름 시나리오", uses: "이럴 때 씁니다", back: "← Archyscape", others: "다른 구성도 예시", preview: "레이어별 그림", appLink: "빈 문서로 시작하기", crumb: "구성도 예시" },
  en: { open: "Start from this example", points: "Key design points", layers: "What's on each layer", flow: "Flow scenario", uses: "Good for", back: "← Archyscape", others: "More diagram examples", preview: "Layer by layer", appLink: "Start with a blank canvas", crumb: "Diagram examples" },
};
