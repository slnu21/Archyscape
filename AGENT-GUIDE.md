# Archyscape 에이전트 가이드

> **For AI agents (English summary).** An Archyscape document (`*.archyscape`) is plain JSON (`schema: "archyscape/0.1"`).
> Infrastructure is drawn as **stacked layers that share one coordinate space** (building → equipment → virtualization → services).
> `edges` connect nodes **within** a layer; `links` connect an upper node to the lower node it depends on (**across** layers).
> To place something "on" a lower node, give it the **same x,y** and add a link. Edit the JSON directly, then run
> `archyscape validate <file>` — exit code 1 means the app will refuse to open it. Use `archyscape new-id` for fresh ids.
> The app notices the file changed on disk and offers to reload it.

이 문서는 Claude Code 같은 AI 에이전트가 Archyscape 문서를 **읽고, 질문에 답하고, 직접 고치기** 위한 매뉴얼입니다. 앱의 내보내기 › AI 컨텍스트 탭에서 "에이전트 매뉴얼 복사"로 이 내용을 그대로 복사할 수 있습니다.

## 1. 일하는 방법

1. **읽기**: `archyscape summary <파일>`로 사람이 읽는 Markdown 요약을, `archyscape list <파일> --json`으로 요소 목록(좌표 포함)을 받습니다. 원본 JSON을 직접 읽어도 됩니다.
2. **답하기**: "UPS-1이 멈추면?" → `archyscape impact <파일> ups-1`.
3. **고치기**: JSON을 직접 수정합니다. 새 id는 `archyscape new-id <파일> <접두어> [개수]`로 받습니다.
4. **검사하기**: 고친 뒤 반드시 `archyscape validate <파일>`을 실행합니다.
   - 종료 코드 0이면 앱에서 열립니다.
   - 종료 코드 1이면 열리지 않으니 오류를 고칩니다.
   - "주의"(자리 어긋남 등)는 열리지만 그림과 모델이 다를 수 있다는 뜻입니다. 의도한 게 아니면 고칩니다.
5. 앱에 그 파일이 열려 있으면 앱이 변경을 알아채고 **다시 불러오기**를 제안합니다. 사용자가 앱에서 저장하지 않은 변경이 있으면 덮일 수 있으니, 고치기 전에 사용자에게 저장했는지 확인하세요.

CLI 실행: `node archyscape.mjs <명령> …`(배포본 옆 파일) 또는 저장소에서 `cd src && npm run build:cli && npm run cli -- <명령> …`.

## 2. 문서 구조

```jsonc
{
  "schema": "archyscape/0.1",          // 바꾸지 않는다
  "title": "본사 IT 인프라",
  "layers":   [ { "id": "L0", "name": "건물·공간", "kind": "site" }, … ],   // 배열 순서 = 아래(0) → 위
  "nodes":    [ … ],                    // 요소(장비·구역·서비스 …)
  "edges":    [ { "id": "e1", "from": "ws-01", "to": "sw-acc", "kind": "network", "label": "1G" } ],  // 같은 레이어 연결
  "links":    [ { "id": "l-2", "from": "svc-web", "to": "vm-web", "kind": "runs-on" } ],              // 레이어 간 관계(위 → 아래)
  "scenarios":[ { "id": "s1", "name": "사내 로그인 요청", "steps": [ { "from": "user", "to": "ws-01", "label": "…" } ] } ],
  "types":    [ { "id": "t-1", "label": "CCTV", "base": "workstation", "icon": "camera" } ]          // 선택: 사용자 정의 개체
}
```

### 레이어 `kind`
`site`(건물·공간) · `infra`(물리 인프라) · `virtual`(가상화) · `service`(서비스) · `custom`

### 요소(node)

```jsonc
{ "id": "host-01", "layer": "L1", "type": "server", "name": "ESXi host-01", "sub": "2U · 256GB",
  "x": 530, "y": 435, "parent": "rack-a", "u": { "pos": 1, "size": 2 },
  "attrs": [ { "key": "IP", "value": "10.0.0.11", "pin": true }, { "key": "OS", "value": "ESXi 8" } ] }
```

- **좌표**: 모든 레이어가 같은 좌표계를 씁니다(기준 바닥 1180×660, 격자 10, 바깥으로 나가도 됨).
  - 일반 요소의 `(x, y)`는 **중심**이고, 카드 크기는 기본 150×52입니다. `w`·`h`로 키울 수 있습니다(위에 여러 개를 올리면 앱이 키움).
  - 그룹 요소의 `(x, y)`는 **왼쪽 위**이고, `w`·`h`로 크기를 정합니다(기본 280×180).
- `parent`: **같은 레이어**의 그룹 id(포함 관계). 요소가 그 그룹 상자 안에 있어야 자연스럽습니다.
- `sub`: 카드 둘째 줄(사양 등). 없으면 종류 이름이 보입니다.
- `custom`: 사용자 정의 개체 `types[].id`. 이름·아이콘만 바뀌고 동작은 `type`을 따릅니다. `type`은 그 정의의 `base`와 같아야 합니다.
- `attrs`: 자유 속성 목록 `[{ "key": "IP", "value": "10.0.0.11", "pin": true }]`(순서대로). IP·OS·담당자·모델·시리얼 같은 정보입니다. `pin: true` 면 카드 아래에 늘 보이고, 나머지는 마우스를 올리면 보입니다. 값은 문자열입니다.
- `ref`: 이 요소의 **상세 파일**(다른 `.archyscape` 파일) — **이 문서 폴더 기준 상대 경로, 구분자 `/`**(예: `"racks/rack-a.archyscape"`, `"../hq.archyscape"`). 큰 구성을 파일 여러 개로 나눌 때 씁니다(구역·랙 같은 그룹에도). 사용자는 카드의 ↗ 로 그 파일을 탭으로 엽니다. 파일을 옮기거나 이름을 바꾸면 이 값도 고치세요. 상세 파일에는 보통 그 요소 자신이 같은 id·같은 좌표로 들어 있어(맨 아래 받침) 그 위에 자세한 구성이 쌓입니다. 앱의 영향 분석은 영향 받은 요소에 상세 파일이 걸려 있으면 그 파일 전체를 영향 받은 것으로 봅니다(ADR 0004).
- `endpoints`: 접속 정보 `[{ "kind": "ssh", "host": "10.0.0.11", "user": "root" }, { "kind": "web", "host": "10.0.0.11", "port": 8443 }]`. `kind` 는 `ssh`·`rdp`·`vnc`·`web`, `port` 가 없으면 22·3389·5900·443 입니다. `user` 는 SSH 만 씁니다. 사용자는 우클릭·더블클릭으로 엽니다.
  - **비밀번호·키·토큰은 절대 넣지 마세요**(그런 필드도 없습니다). 인증은 접속할 때 그 프로그램이 묻습니다.
  - `host` 는 영문·숫자·`. - _ : [ ] %` 만 쓰고 `-` 로 시작하지 않습니다. 어기면 앱이 열지 않습니다.
- `u`: 랙(`type: "rack"`)의 직계 자식일 때만 씁니다. `pos`는 아래에서 1부터 시작하는 U, `size`는 차지하는 U 수입니다. 랙 높이는 랙의 `units`(기본 42)이고, 같은 랙 안에서 겹치면 안 됩니다.

### 요소 `type`

| 분류 | type (그룹은 ★) |
|---|---|
| 기본 | `zone`★(구역 실선) · `zoneDashed`★(구역 점선) · `note`(메모·일반 카드) |
| 네트워크 | `router` · `switch` · `firewall` · `ap` |
| 서버·전원 | `server` · `rack`★ · `storage` · `ups` · `workstation` |
| 가상화 | `cluster`★ · `vm` · `vswitch` · `container` |
| 소프트웨어 | `service` · `web` · `db` · `queue` · `user` |

모르는 `type`도 열리지만 메모처럼 보입니다. 없는 종류가 필요하면 `types`에 사용자 정의 개체를 만드세요.

### 같은 레이어 연결 `edges[].kind`
`network` · `power`(전원 — 영향 분석이 따라감) · `storage` · `data`(화살표) · `logical`

### 레이어 간 관계 `links[].kind` — `from`(위)이 `to`(아래)에 의존

| kind | 뜻 | 예 |
|---|---|---|
| `runs-on` | ~ 위에서 실행 | VM → 서버, 서비스 → VM |
| `located-in` | ~ 안에 설치 | 랙·장비 → 구역(전산실) |
| `uses` | ~ 를 사용 | 사용자 → PC |
| `uplink` | ~ 로 올라감 | 가상 스위치 → 물리 스위치 |
| `stored-on` | ~ 에 저장 | VM → 스토리지 |

## 3. 지켜야 할 규칙 (validate 가 검사)

- id는 문서 전체(레이어·요소·연결·관계·시나리오·사용자 개체)에서 **유일**합니다. 관례는 `접두어-번호`입니다(`new-id`가 만들어 줌).
- `edges`의 양 끝은 **같은 레이어**, `links`의 양 끝은 **다른 레이어**입니다.
- 참조(`layer`·`parent`·`from`·`to`)는 존재해야 합니다. `parent`는 같은 레이어의 **그룹**이어야 하고 순환하면 안 됩니다.
- 숫자는 숫자로 씁니다(`x`, `y`, `w`, `h`, `u.pos`, `u.size`, `units`는 정수 권장). `attrs` 의 `key`·`value` 는 문자열, `pin` 은 true/false 입니다.
- `schema`는 바꾸지 않습니다. 알려진 필드 외의 필드는 넣지 마세요(앱이 저장할 때 없어질 수 있음).

## 4. 그림과 모델을 맞추는 법 (주의 항목)

- 위 요소는 **관계를 맺은 아래 요소 위에** 놓습니다(위 요소의 중심이 아래 요소 상자 안).
  - 일반 위 일반이 하나면 **같은 x, y**(예: VM은 그 호스트의 x, y).
  - 한 일반 요소 위에 같은 레이어의 위 요소가 **여럿**이면 아래 요소를 키우고(`w`·`h`) 그 안에 격자로 나란히 둡니다. 칸은 아래 요소 위쪽 이름 줄(52) 아래부터, 여백 10·간격 10입니다. 직접 계산하기 번거로우면 같은 x, y 로 넣고 사용자에게 앱의 "앵커에 맞추기"를 누르게 하세요.
  - 그룹 앵커(구역·랙) 위면 그 상자 안.
- 위치를 정하는 관계는 요소마다 하나입니다. 우선순위는 `runs-on` > `located-in` > `uplink` > `uses` > `stored-on`입니다. 그래서 VM이 `runs-on` 호스트와 `stored-on` 스토리지를 함께 가지면 호스트 위에 둡니다.
- 아래 요소를 옮기면 그 위 요소들도 같은 만큼 옮기세요(앱에서 끌 때도 위에 놓인 요소가 따라옵니다).
- `validate`의 "자리 어긋남"은 이 규칙을 어긴 요소입니다. 사용자는 앱의 "앵커에 맞추기"로도 고칠 수 있습니다.

## 5. 자주 하는 편집

**호스트 위에 VM 추가**(host-02 가 L1 의 (750, 435)에 있고, L2 에 클러스터 `cl` 이 그 자리를 감싼다):

```jsonc
// nodes 에
{ "id": "vm-3", "layer": "L2", "type": "vm", "name": "VM batch-01", "sub": "4vCPU · 16GB", "x": 750, "y": 435, "parent": "cl" }
// links 에
{ "id": "l-17", "from": "vm-3", "to": "host-02", "kind": "runs-on" }
// 가상 스위치에 연결하려면 edges 에
{ "id": "e-12", "from": "vsw", "to": "vm-3", "kind": "network" }
```

**VM 을 다른 호스트로 옮기기**: VM의 `x, y`를 새 호스트 좌표로 바꾸고, 그 VM의 `runs-on` 관계의 `to`를 새 호스트로 바꿉니다. 그 VM 위의 서비스도 같은 좌표로 옮깁니다.

**장비 삭제**: 그 요소를 지울 때 함께 지울 것이 있습니다.
- 그 요소를 가리키는 `edges`·`links`
- 그 요소가 들어간 시나리오 단계(동시 갈래 `also`만 그 요소를 지나면 그 갈래만)
- 그 요소를 `parent`로 둔 요소의 `parent`

**랙에 서버 넣기**: 서버를 랙 상자 안에 두고 `parent`를 랙 id로, `u`를 빈칸으로 합니다(같은 랙의 다른 장비와 겹치지 않게).

**흐름 시나리오 추가**: `scenarios`에 `{ id, name, steps }`를 넣습니다.
- 각 단계 `{ from, to, label }`은 요소 id 두 개입니다.
- 같은 레이어면 연결선을 따라가고, 다른 레이어면 레이어를 오가는 이동으로 재생됩니다.
- 한 단계에서 여러 곳으로 **동시에** 나가면(병렬) 선택 필드 `also: [{ from, to }]`에 나머지 갈래를 넣습니다. 예: `{ "from": "lb", "to": "web-1", "label": "분산", "also": [{ "from": "lb", "to": "web-2" }] }`. 주 갈래(`from`/`to`)와 같은 갈래는 넣지 않습니다. 다음 단계는 주 갈래의 `to`에서 이어지는 것이 보통입니다.

## 6. 하지 말 것

- 사용자가 앱에서 고치는 중인 파일을 묻지 않고 덮어쓰지 마세요. 앱은 다시 불러오기를 제안하지만, 사용자가 무시하고 저장하면 에이전트의 변경이 덮입니다.
- 좌표를 무작위로 흩뜨리지 마세요. 새 요소는 관계를 맺을 아래 요소 위, 또는 같은 레이어의 빈자리(격자 10 단위)에 둡니다.
- `id`를 바꾸지 마세요(관계·시나리오가 id로 이어져 있음). 이름은 `name`을 바꿉니다.
