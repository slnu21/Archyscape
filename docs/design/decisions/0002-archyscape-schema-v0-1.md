# ADR 0002 — 문서 스키마 `archyscape/0.1`

- 상태: 채택(Accepted) — 0.x 동안은 호환성 보장 없음(공개 전 안정화)
- 날짜: 2026-11-04

## 맥락

그림이 아니라 **모델**이 제품의 핵심이다. 편집기·분해도·영향 분석·흐름 재생·AI 내보내기·(후속) MCP가 모두 같은 문서를 읽는다. 레이어 안의 연결과 레이어 사이의 의존 관계를 구분해야 영향 분석과 수직 추적이 가능하다.

## 결정

파일 `.archyscape` = UTF-8 JSON:

```ts
interface ArchyDoc {
  schema: "archyscape/0.1";
  title: string;
  layers: Layer[];        // 배열 순서 = 아래(0) → 위
  nodes: Node[];
  edges: Edge[];          // 같은 레이어 안의 연결
  links: Link[];          // 레이어 사이 관계: from(위) 이 to(아래) 에 의존
  scenarios: Scenario[];
}
Layer    { id, name, kind: "site"|"infra"|"virtual"|"service"|"custom" }
Node     { id, layer, type, name, sub?, x, y, w?, h?, parent? }
         // 일반 노드: (x,y) = 중심, 150×52 고정. 그룹(type 카탈로그의 group): (x,y) = 좌상단 + w,h
         // parent = 같은 레이어의 그룹 id (포함 관계)
Edge     { id, from, to, kind: "network"|"power"|"storage"|"data"|"logical", label? }
Link     { id, from, to, kind: "runs-on"|"located-in"|"uses"|"uplink"|"stored-on" }
Scenario { id, name, steps: { from, to, label }[] }
         // step 의 from/to 가 같은 레이어면 edge 경로, 다르면 레이어 간 이동
```

불변식(파서가 검사):
- id 는 문서 전체에서 유일, 참조(layer·parent·from·to)는 존재해야 한다.
- edge 의 양 끝은 같은 레이어, link 의 양 끝은 다른 레이어.
- parent 는 같은 레이어의 그룹이고 순환이 없다.

영향 분석 전파 규칙: 대상 X가 멈추면 → X의 자식(parent=X), X에 의존하는 link의 from, X에서 나가는 `power` edge의 to 가 영향을 받고, 재귀적으로 퍼진다.

## 근거

- 엣지(레이어 내)와 링크(레이어 간)를 분리하면 레이어 단위 렌더와 수직 추적이 모두 단순해진다.
- 모든 레이어가 같은 좌표계를 쓰므로 노드 좌표만으로 비춰 보기·분해도·앵커 스냅이 성립한다.
- 평문 JSON이라 AI 에이전트가 직접 읽고 생성할 수 있다(Markdown 요약은 파생물).

## 영향

- 스키마를 바꿀 때는 `schema` 버전을 올리고 `core/serialize.ts`에 마이그레이션을 추가한다.
- 0.x 기간에는 파괴적 변경 허용. 공개(MIT) 전 1.0 고정 검토.
