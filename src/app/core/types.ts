// 문서 스키마 archyscape/0.1 — ADR 0002. 이 파일이 모델의 단일 진실원이다.

export const SCHEMA = "archyscape/0.1" as const;

export type LayerKind = "site" | "infra" | "virtual" | "service" | "custom";
export type EdgeKind = "network" | "power" | "storage" | "data" | "logical";
export type LinkKind = "runs-on" | "located-in" | "uses" | "uplink" | "stored-on";

export interface Layer {
  id: string;
  name: string;
  kind: LayerKind;
}

/** 일반 노드는 (x,y) = 중심. 그룹 노드는 (x,y) = 좌상단 + w,h. */
export interface ArchyNode {
  id: string;
  layer: string;
  type: string;
  name: string;
  sub?: string;
  x: number;
  y: number;
  w?: number;
  h?: number;
  /** 같은 레이어 그룹의 id (포함 관계) */
  parent?: string;
  /** 사용자 정의 개체(doc.types)의 id — 이름·아이콘만 바꾸고, 동작(그룹 여부·관계 제안)은 type 을 따른다 */
  custom?: string;
  /** 랙 안 장비의 U 위치(아래에서 1 부터 시작 U, 차지하는 U 수) — 랙의 직계 자식일 때만 의미 */
  u?: { pos: number; size: number };
  /** 랙 높이(U). 없으면 42 */
  units?: number;
  /** 자유 속성(IP·OS·담당자 등) — 순서대로. pin 이면 카드 아래에 늘 보인다 */
  attrs?: Attr[];
  /** 접속 정보(SSH·RDP·VNC·웹) — 비밀번호는 넣지 않는다 */
  endpoints?: Endpoint[];
  /** 연결한 다른 저장 파일 — 이 문서 폴더 기준 상대 경로(`/`), 드라이브가 다르면 절대 경로. ADR 0003 */
  ref?: string;
}

export type EndpointKind = "ssh" | "rdp" | "vnc" | "web";

export interface Endpoint {
  kind: EndpointKind;
  host: string;
  /** 없으면 종류별 기본(22·3389·5900·443) */
  port?: number;
  /** SSH 사용자(선택) */
  user?: string;
}

export interface Attr {
  key: string;
  value: string;
  pin?: boolean;
}

/** 사용자가 이름 붙여 쓰는 개체 종류. 동작은 기본 종류(base)를 따르고 보이는 것만 바꾼다. */
export interface CustomType {
  id: string;
  label: string;
  /** 동작 기준이 되는 기본 종류(NODE_TYPES 키) */
  base: string;
  /** 아이콘 이름(없으면 base 의 아이콘) */
  icon?: string;
  /** 아이콘 대신 보여 줄 짧은 글자(1–2자) */
  glyph?: string;
}

/** 같은 레이어 안의 연결 */
export interface Edge {
  id: string;
  from: string;
  to: string;
  kind: EdgeKind;
  label?: string;
}

/** 레이어 사이 관계 — from(위) 이 to(아래) 에 의존 */
export interface Link {
  id: string;
  from: string;
  to: string;
  kind: LinkKind;
}

/** 같은 단계에서 동시에 나가는 다른 갈래(병렬 흐름) */
export interface Branch {
  from: string;
  to: string;
}

export interface Step {
  from: string;
  to: string;
  label: string;
  /** 선택 — 이 단계와 동시에 일어나는 다른 갈래. 없거나 빈 배열이면 단방향(ADR 0002 추가 절) */
  also?: Branch[];
}

export interface Scenario {
  id: string;
  name: string;
  steps: Step[];
}

export interface ArchyDoc {
  schema: typeof SCHEMA;
  title: string;
  /** 배열 순서 = 아래(0) → 위 */
  layers: Layer[];
  nodes: ArchyNode[];
  edges: Edge[];
  links: Link[];
  scenarios: Scenario[];
  /** 사용자 정의 개체 종류(선택 — 없으면 빈 것과 같다) */
  types?: CustomType[];
}

export type Pt = [number, number];
