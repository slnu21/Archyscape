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

## 추가 (2026-11-05) — 사용자 정의 개체

```
ArchyDoc.types?  CustomType[]   // 없거나 비면 저장하지 않는다
CustomType { id, label, base, icon?, glyph? }
         // base = 동작 기준이 되는 기본 종류(NODE_TYPES 키). icon 은 아이콘 이름, glyph 는 아이콘 대신 1–2자
ArchyNode.custom?  string        // CustomType.id
```

- 노드의 `type` 은 **늘 기본 종류(base)** 다. 그래서 그룹 여부·좌표 의미·앵커 관계 제안·영향 분석은 그대로이고, `custom` 은 보이는 이름·아이콘만 바꾼다.
- `custom` 이 없는 정의를 가리켜도 오류가 아니다. 기본 종류로 보인다(fail-soft). 종류를 지우면 노드는 남고 `custom` 만 빠진다.
- 정의의 base 를 바꾸면 그 종류로 만든 노드의 `type` 도 따라 바뀐다. 다만 그룹 ↔ 일반이 갈리는 변경은 좌표 의미(중심 ↔ 좌상단)가 달라지므로, 쓰는 노드가 있으면 거절한다.
- `CustomType.id` 도 문서 전체 id 유일성 검사에 들어간다(`t-N`).
- **버전은 그대로 `archyscape/0.1`.** 선택 필드를 더한 것뿐이라 옛 파일은 그대로 열린다. 옛 앱으로 새 파일을 열면 내 개체는 기본 종류로 보이고, 그 앱에서 저장하면 `types` 가 빠진다. 0.x 비공개 기간이라 감수한다. 앞으로도 추가형 선택 필드는 버전을 올리지 않고, 의미를 바꾸거나 필드를 지울 때만 올린다.
- 정의는 **문서에 저장**한다. 파일 하나로 다니고 AI 내보내기에도 담기기 때문이다. 여러 문서가 함께 쓰는 앱 전역 라이브러리는 후속 과제다.

## 추가 (2026-11-05) — 랙 U 슬롯

```
ArchyNode.u?      { pos, size }   // 랙의 직계 자식 장비: 아래에서 1 부터 시작 U, 차지하는 U 수(정수 ≥ 1)
ArchyNode.units?  number          // 랙 높이(U), 없으면 42
```

- 파서는 정수·범위만 검사한다. 겹침·랙 높이 벗어남은 파일을 막지 않고 화면(정면도 빨강·패널 목록)으로 알린다(fail-soft).
- 장비가 다른 그룹으로 옮겨지거나(끌기·맞추기) 장비만 복사해 붙이면 `u` 는 빠진다. 랙째 복사하면 유지한다.
- 선택 필드 추가라 버전은 `archyscape/0.1` 그대로.

## 추가 (2026-11-06) — 일반 카드 크기

- 일반 요소도 `w`·`h` 를 가질 수 있다. (x, y) 는 그대로 **중심**이고, 없으면 기본 150×52다. 기본 크기면 저장하지 않는다.
- 앱은 한 일반 요소 위에 같은 레이어의 위 요소가 여럿 놓이면 그 요소를 키우고, 위 요소를 그 안 격자(이름 줄 52 아래)에 놓는다. 커진 요소를 부모 그룹과 아래 앵커가 품도록 넓히고, 이것이 아래로 이어진다(`core/stack.ts`).
- 선택 필드 추가라 버전은 `archyscape/0.1` 그대로. 옛 앱은 `w`·`h` 를 무시하고 기본 크기로 그린다.
## 추가 (2026-11-06) — 자유 속성

- 요소에 `attrs?: { key: string; value: string; pin?: boolean }[]`. 순서가 있고, 빈 목록이면 필드를 뺀다.
- `pin` 은 카드 아래에 늘 보일지(문서 데이터라 이미지·뷰어에도 같게). "모두 늘 보이기"는 앱 설정(`prefs.json` 의 `attrMode`)으로, 문서에 넣지 않는다.
- 모양이 틀리면(문자열이 아님 등) 열지 않는다(`validate`). 선택 필드 추가라 버전 그대로.
## 추가 (2026-11-06) — 접속 정보

- 요소에 `endpoints?: { kind: "ssh"|"rdp"|"vnc"|"web"; host: string; port?: number; user?: string }[]`. 포트가 없으면 종류별 기본값. 비밀번호·키 필드는 두지 않는다(인증은 각 프로그램이).
- 파일은 남이 만든 것일 수 있다. 그래서 실행은 Rust(`launch.rs`)가 호스트·사용자·뷰어 경로를 다시 검사하고, 셸 없이 프로그램 + 인자 배열로 띄운다. `-` 로 시작하는 값(옵션 주입)과 셸 특수 문자는 거절한다.
- VNC 뷰어 경로와 "IP 숨기기"는 앱 설정(`prefs.json`)이다. 문서에 넣지 않는다.
- 선택 필드 추가라 버전 그대로.