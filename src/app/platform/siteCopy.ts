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
  langName: string;
}

export const APP_COPY: Record<SiteLang, AppCopy> = {
  ko: {
    title: "Archyscape — 레이어로 쌓아 그리는 인프라 구성도",
    desc: "건물·랙·서버·가상화·서비스를 같은 자리에 레이어로 겹쳐 그리는 온프레미스 인프라 구성도 도구. 영향 분석·흐름 재생·이미지/HTML/AI 내보내기. 설치·가입 없이 브라우저에서, 파일은 내 PC 밖으로 나가지 않습니다.",
    narrow: "편집은 PC 화면에 맞춰져 있어요. 폰에서는 아래 소개와 예제를 먼저 둘러보세요.",
    narrowLink: "소개·예제 보기 ↓",
    h1: "레이어로 쌓아 그리는 인프라 구성도",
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
    examplesH: "예제로 시작하기",
    houseLabel: "Ondol Works 의 다른 도구",
    houseTitle: "README.md — 브라우저 마크다운 뷰어",
    houseDesc: "구성도와 함께 쓰는 운영 문서·인수인계서를 설치 없이 열고 고칩니다.",
    footer: "Ondol Works — 곁에서 조용히 데우는 로컬 도구",
    langName: "한국어",
  },
  en: {
    title: "Archyscape — layered infrastructure diagrams",
    desc: "Draw on-premises infrastructure as stacked layers — building, racks, servers, virtualization and services in the same place. Impact analysis, flow playback, image/HTML/AI export. No install, no sign-up; your files never leave your computer.",
    narrow: "Editing is built for a desktop screen. On a phone, browse the overview and examples below first.",
    narrowLink: "Overview & examples ↓",
    h1: "Infrastructure diagrams, drawn in layers",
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
    examplesH: "Start from an example",
    houseLabel: "More from Ondol Works",
    houseTitle: "README.md — Markdown viewer in your browser",
    houseDesc: "Open and edit the runbooks and handover notes that go with your diagrams — nothing to install.",
    footer: "Ondol Works — small local tools that keep you warm",
    langName: "English",
  },
};

export interface ExampleCopy {
  h1: string;
  lead: string;
  paras: string[];
  uses: string[];
}

export const EXAMPLE_COPY: Record<string, Record<SiteLang, ExampleCopy>> = {
  "three-tier": {
    ko: {
      h1: "3티어 웹 서비스 구성도",
      lead: "웹 서버·WAS·DB 를 DMZ 와 내부망에 나눠 둔 가장 흔한 구성을 장비 레이어와 서비스 레이어로 겹쳐 그렸습니다.",
      paras: [
        "아래 레이어에는 인터넷 라우터, 방화벽, L4 로드밸런서와 WEB·WAS·DB 서버가, 위 레이어에는 그 위에서 도는 Nginx·주문 API·PostgreSQL 이 같은 자리에 놓여 있습니다. 서비스와 서버가 \"이 위에서 돈다\" 관계로 이어져 있어 DB-01 을 골라 영향 분석을 누르면 주문 DB 와 그것을 부르는 주문 API 까지 함께 표시됩니다.",
        "시나리오 \"고객 주문 요청\"을 재생하면 요청이 라우터 → 방화벽 → VIP → WEB-01 → Nginx → API → DB 로 흘러가고 대기 DB 로 복제되는 순서를 점으로 따라갈 수 있습니다. 제안서나 운영 인수인계 자료에 넣을 그림은 내보내기 › 이미지에서 PNG 로 복사하면 됩니다.",
      ],
      uses: ["웹 서비스 신규 구축 제안서의 시스템 구성도", "서버 교체·증설 전 영향 범위 확인", "운영 인수인계 때 요청 흐름 설명"],
    },
    en: {
      h1: "Three-tier web service diagram",
      lead: "The classic split — web servers in the DMZ, application and database servers inside — drawn as an equipment layer with the services stacked on top.",
      paras: [
        "The lower layer holds the internet router, firewall, L4 load balancer and the WEB, WAS and DB servers; the layer above holds Nginx, the order API and PostgreSQL in the same positions. Services are linked to their servers with \"runs on\", so selecting DB-01 and running impact analysis lights up the order database and the API that calls it.",
        "Play the \"Customer places an order\" scenario to follow a request from router to firewall, VIP, WEB-01, Nginx, the API and the database, then on to the standby replica. For a proposal or handover document, copy a PNG from Export › Image.",
      ],
      uses: ["System diagram for a new web service proposal", "Checking the blast radius before replacing a server", "Walking a new operator through the request path"],
    },
  },
  "dr-pair": {
    ko: {
      h1: "DR 이중화 구성도",
      lead: "주 센터와 DR 센터를 나란히 두고 스토리지 복제·DB 로그 복제·GSLB 전환까지 한 장에 담은 재해 복구 구성입니다.",
      paras: [
        "공간 레이어에 서울 주 센터와 대전 DR 센터를, 장비 레이어에 양쪽의 방화벽·코어 스위치·AP/DB 서버·스토리지를 같은 모양으로 배치했습니다. 두 센터 사이 전용 회선과 스토리지 비동기 복제(RPO 15분)는 연결선 이름으로 적어 두어, 그림만 보고도 복구 시점 목표를 읽을 수 있습니다.",
        "\"주 센터 장애 → DR 전환\" 시나리오는 평시 복제에서 시작해 GSLB 가 DR 로 돌리고 대기 DB 가 승격되기까지를 순서대로 보여 줍니다. 모의 훈련 계획서나 감사 대응 자료에서 \"장애가 나면 무엇이 어떤 순서로 넘어가는가\"를 설명할 때 쓰기 좋습니다.",
      ],
      uses: ["DR 모의 훈련 계획서·결과 보고서", "ISMS·감사 대응용 이중화 구성 설명", "센터 이전·회선 증설 검토"],
    },
    en: {
      h1: "Disaster recovery (DR) pair diagram",
      lead: "A primary site and a DR site side by side, with storage replication, database log shipping and the GSLB failover on one canvas.",
      paras: [
        "The site layer holds the primary site in Seoul and the DR site in Daejeon; the equipment layer mirrors firewalls, core switches, app and DB servers and storage on both sides. The leased line and the async storage replication (RPO 15 minutes) are written on the connections themselves, so the recovery point objective is readable straight off the picture.",
        "The \"Primary fails → switch to DR\" scenario steps from normal replication to GSLB failing over and the standby database being promoted. It is a handy way to explain, in a drill plan or an audit, what moves where and in which order when the primary goes down.",
      ],
      uses: ["DR drill plans and post-drill reports", "Explaining redundancy for audits and certifications", "Planning a site move or a bigger link"],
    },
  },
  "rack-42u": {
    ko: {
      h1: "42U 랙 실장도",
      lead: "랙 하나에 ToR 스위치·방화벽·관리 스위치·DB/APP 서버·스토리지·UPS 를 U 위치까지 적어 넣은 실장도 예제입니다.",
      paras: [
        "랙은 높이(42U)를 가진 그룹이고, 안에 넣은 장비마다 차지하는 U 위치를 적을 수 있습니다. 랙을 고르면 오른쪽 패널에 정면도가 나와 빈 자리와 겹친 자리를 바로 볼 수 있고, 장비를 새로 넣으면 아래에서부터 빈 U 를 찾아 줍니다.",
        "서버 카드 아래에는 IP 속성이 고정 표시되어 있어 실장도와 IP 대장을 따로 들고 다닐 필요가 없습니다. 내보낼 때 \"IP 숨기기\"를 켜면 외부에 보낼 그림에서는 주소만 가려집니다. 엑셀 자산 대장이 있다면 CSV 로 저장해 파일 ▾ › CSV 가져오기로 한 번에 불러올 수도 있습니다.",
      ],
      uses: ["전산실 실사·랙 실장 현황 정리", "신규 장비 입고 전 빈 U·전원 확인", "자산 대장(CSV)과 실제 배치 맞추기"],
    },
    en: {
      h1: "42U rack elevation",
      lead: "One rack with ToR switches, a firewall, a management switch, DB and app servers, storage and a UPS — each placed at its U position.",
      paras: [
        "A rack is a group with a height (42U), and every device inside can carry the U slots it occupies. Select the rack and the side panel shows a front view with free and overlapping slots; new devices are dropped into the lowest free U automatically.",
        "Server cards pin their IP attribute underneath, so the rack elevation and the IP list stay in one place. Turn on \"Hide IPs\" when exporting and only the addresses are masked in the picture you send out. If your asset register lives in Excel, save it as CSV and bring it in with File ▾ › Import CSV.",
      ],
      uses: ["Documenting a server room walk-through", "Checking free U and power before new hardware arrives", "Reconciling the asset register (CSV) with what's actually racked"],
    },
  },
  "net-separation": {
    ko: {
      h1: "망 분리 구성도",
      lead: "업무망과 인터넷망을 나누고 인터넷은 VDI 로만, 자료는 망연계 서버로만 오가게 한 논리적 망 분리 구성입니다.",
      paras: [
        "공간 레이어에 업무망·인터넷망 구역을, 장비 레이어에 각 망의 스위치·방화벽과 두 망 사이의 망연계 서버를, 가상화 레이어에 인터넷 VDI 풀을, 맨 위에 임직원과 그룹웨어·외부 웹사이트·자료 반출입 승인을 올렸습니다. 업무 PC 는 인터넷이 막혀 있고, 임직원은 VDI 화면으로만 바깥을 봅니다.",
        "\"인터넷 자료를 업무망으로\" 시나리오는 VDI 에서 내려받은 파일이 반입 신청·승인을 거쳐 망연계 서버를 지나 업무 PC 에 닿기까지를 보여 줍니다. 망 분리 점검이나 보안 교육에서 \"자료는 어디로만 들어올 수 있는가\"를 설명할 때 그대로 쓸 수 있습니다.",
      ],
      uses: ["망 분리 의무 점검·보안 감사 자료", "VDI 도입·확장 검토", "임직원 보안 교육용 자료 반출입 절차 설명"],
    },
    en: {
      h1: "Network separation diagram",
      lead: "A business network and an internet network kept apart: the internet only through VDI, files only through a cross-domain transfer server.",
      paras: [
        "The site layer marks the business and internet zones; the equipment layer holds each side's switches and firewalls plus the cross-domain server between them; the virtualization layer holds the internet VDI pool; and the top layer shows employees, groupware, outside websites and the transfer approval. Work PCs have no internet — employees see the outside world only as a VDI screen.",
        "The \"Bringing an internet file inside\" scenario follows a file downloaded in VDI through the transfer request and approval, across the cross-domain server and onto a work PC. It is a ready-made picture for a separation audit or security training on where files are allowed to come in.",
      ],
      uses: ["Network separation compliance checks and audits", "Planning a VDI rollout", "Security training on the file transfer procedure"],
    },
  },
};

export const EXAMPLE_UI: Record<SiteLang, { open: string; layers: string; flow: string; uses: string; back: string; others: string; preview: string; appLink: string }> = {
  ko: { open: "이 예제로 편집기 열기", layers: "레이어별 구성", flow: "흐름 시나리오", uses: "이럴 때 씁니다", back: "← Archyscape", others: "다른 예제", preview: "레이어별 그림", appLink: "빈 문서로 시작하기" },
  en: { open: "Open this example in the editor", layers: "What's on each layer", flow: "Flow scenario", uses: "Good for", back: "← Archyscape", others: "More examples", preview: "Layer by layer", appLink: "Start with a blank canvas" },
};
