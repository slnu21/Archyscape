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

export interface Step {
  from: string;
  to: string;
  label: string;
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
}

export type Pt = [number, number];
