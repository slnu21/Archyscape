import type { EdgeKind, LayerKind, LinkKind } from "./types";

/** 모든 레이어가 공유하는 바닥 크기 — 분해도·네비게이터 투영의 기준 */
export const FLOOR_W = 1180;
export const FLOOR_H = 660;
/** 일반 노드 카드 크기 */
export const NODE_W = 150;
export const NODE_H = 52;
export const GRID = 10;

export interface NodeTypeInfo {
  label: string;
  icon: string;
  cat: string;
  group?: boolean;
  dashed?: boolean;
}

export const CATEGORIES = ["기본", "네트워크", "서버·전원", "가상화", "소프트웨어"] as const;

export const NODE_TYPES: Record<string, NodeTypeInfo> = {
  zone: { label: "구역(실선)", icon: "zone", cat: "기본", group: true },
  zoneDashed: { label: "구역(점선)", icon: "zoneDashed", cat: "기본", group: true, dashed: true },
  note: { label: "메모", icon: "note", cat: "기본" },
  router: { label: "라우터", icon: "router", cat: "네트워크" },
  switch: { label: "스위치", icon: "switch", cat: "네트워크" },
  firewall: { label: "방화벽", icon: "firewall", cat: "네트워크" },
  ap: { label: "무선 AP", icon: "ap", cat: "네트워크" },
  server: { label: "서버", icon: "server", cat: "서버·전원" },
  rack: { label: "랙", icon: "rack", cat: "서버·전원", group: true },
  storage: { label: "스토리지", icon: "storage", cat: "서버·전원" },
  ups: { label: "UPS", icon: "ups", cat: "서버·전원" },
  workstation: { label: "워크스테이션", icon: "workstation", cat: "서버·전원" },
  cluster: { label: "클러스터", icon: "cluster", cat: "가상화", group: true, dashed: true },
  vm: { label: "가상 머신", icon: "vm", cat: "가상화" },
  vswitch: { label: "가상 스위치", icon: "vswitch", cat: "가상화" },
  container: { label: "컨테이너", icon: "container", cat: "가상화" },
  service: { label: "서비스", icon: "service", cat: "소프트웨어" },
  web: { label: "웹 서버", icon: "web", cat: "소프트웨어" },
  db: { label: "데이터베이스", icon: "db", cat: "소프트웨어" },
  queue: { label: "메시지 큐", icon: "queue", cat: "소프트웨어" },
  user: { label: "사용자", icon: "user", cat: "소프트웨어" },
};

/** 모르는 타입(새 버전 파일 등)도 깨지지 않게 메모처럼 다룬다 — fail-soft */
export function typeInfo(type: string): NodeTypeInfo {
  return NODE_TYPES[type] ?? { label: type, icon: "note", cat: "기본" };
}

export const LAYER_KINDS: Record<LayerKind, string> = {
  site: "건물·공간",
  infra: "물리 인프라",
  virtual: "가상화",
  service: "서비스",
  custom: "사용자 정의",
};

export const EDGE_KINDS: Record<EdgeKind, string> = {
  network: "네트워크",
  power: "전원",
  storage: "스토리지",
  data: "데이터 흐름",
  logical: "논리",
};

/** 연결 도구로 이을 때 레이어 종류별 기본 연결 종류 */
export const DEFAULT_EDGE_KIND: Record<LayerKind, EdgeKind> = {
  site: "logical",
  infra: "network",
  virtual: "network",
  service: "data",
  custom: "logical",
};

export const LINK_KINDS: Record<LinkKind, string> = {
  "runs-on": "실행 위치",
  "located-in": "설치 위치",
  uses: "사용",
  uplink: "업링크",
  "stored-on": "저장 위치",
};
