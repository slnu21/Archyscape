# Microsoft Store 리스팅 (KO / EN)

제품: **Archyscape** · 가격: **무료**(2026-12-07 결정, 체험판·앱 내 구매 없음) · 카테고리: 개발자 도구(Developer tools) · 연령: 전체 이용가 · 스크린샷: `screenshots/0{1..4}-{ko,en}.png`(1440×900).

---

## 한국어 (ko-KR)

**짧은 소개:**
건물 → 장비 → 가상화 → 서비스를 같은 자리의 레이어로 쌓아 그리는 온프레미스 인프라 구성도 도구. 영향 분석·흐름 재생·AI 내보내기, 100% 오프라인.

**설명:**
인프라 구성도는 보통 그림 한 장이라 "이 서비스는 어느 VM 에서, 그 VM 은 어느 호스트·랙·전산실에서 도는가"를 따라가기 어렵습니다. Archyscape 는 **건물 → 장비 → 가상화 → 서비스**를 같은 좌표의 레이어로 겹쳐 그리고, 레이어 사이 관계를 모델로 저장합니다. 그림이 곧 데이터입니다.

**"UPS-1 이 멈추면 무엇이 멈추나?"** — 요소 하나를 고르면 그 위에 기대는 VM·서비스까지 한 번에 보여 줍니다. **분해도**는 모든 레이어를 비스듬히 띄워 위아래 관계를 한눈에 보여 주고, 휠로 확대해 자세히 봅니다.

**흐름을 기록하고 재생합니다.** ● 기록을 켜고 요소를 차례로 누르면 패킷·데이터의 경로가 단계가 됩니다. Shift+클릭으로 동시에 나가는 갈래를 더하고, 재생하면 점이 레이어를 오가며 움직입니다. 배속을 바꾸고, 확대해 둔 분해도에서는 화면이 점을 따라갑니다.

**나누고 넘깁니다.** 큰 구성은 전산실·랙 단위 상세 파일로 나눠 탭으로 오갑니다. 앱이 없는 사람에게는 파일 하나짜리 HTML 뷰어로, 파워포인트에는 PNG 복사로, 기술 문서·보고서에는 레이어를 가로 띠로 쌓은 평면 계층도로, AI 에게는 Markdown 요약으로 넘깁니다. AI 에이전트용 매뉴얼과 CLI 가 있어 에이전트가 문서를 직접 고칠 수도 있습니다.

**100% 오프라인.** 계정·추적·통신이 없습니다. 문서는 사용자가 고른 곳의 로컬 파일(.archyscape, JSON)입니다.

**주요 기능:**
- 레이어별 편집 · 아래 레이어 비춰 보기 · 쌓아 그리기(아래를 끌면 위가 따라옴)
- 레이어 간 관계(실행 위치·설치 위치·저장 위치…) — 아래 레이어 어디로든
- 영향 분석 — 상세 파일까지
- 분해도(아이소메트릭) — 확대·이동, 레이어 강조
- 흐름 시나리오 ● 기록 · 동시 갈래 · 배속 · 점 따라가기
- 상세 파일로 나누기 · 탭 · 떼어 내기
- 내 개체(CCTV·PLC 등 직접 만든 종류)
- 랙 U 배치 · 자동 정리
- 자유 속성(IP·OS·담당) · SSH/RDP/VNC/웹 바로 열기(비밀번호 저장 안 함)
- 찾기(Ctrl+F) · CSV 자산 대장 가져오기
- 내보내기: HTML 뷰어 · PNG/SVG · 평면 계층도(레이어 쌓기) · Markdown/JSON · IP 숨기기
- AI 에이전트 매뉴얼 · CLI · 외부 변경 다시 불러오기
- 한국어·영어

**검색어(Search terms, 7개·각 30자 이내):**
인프라 구성도 · 네트워크 구성도 · 서버 구성도 · 전산실 랙 배치 · 아키텍처 다이어그램 · 장애 영향 분석 · 온프레미스

---

## English (en-US)

**Short description:**
Draw on-premises infrastructure as stacked layers — building, equipment, virtualization, services — in one shared space. Impact analysis, flow playback and AI-ready export, fully offline.

**Description:**
Infrastructure diagrams are usually a single picture, so it's hard to trace which VM a service runs on, and which host, rack and room that VM lives in. Archyscape stacks **building → equipment → virtualization → services** as layers sharing one coordinate space and stores the relations between them as a model. The drawing is the data.

**"What stops if UPS-1 fails?"** — pick an element and see every VM and service that depends on it. The **exploded view** lifts all layers into an isometric stack so the vertical relations read at a glance; zoom in with the wheel for detail.

**Record and play flows.** Turn on ● Record and click elements in order — the path of a packet or request becomes steps. Shift+click adds a parallel branch. Playback moves a dot across layers, with adjustable speed, and a zoomed exploded view follows the dot.

**Split and share.** Break a large estate into per-room or per-rack detail files and move between them in tabs. Share a single-file HTML viewer with people who don't have the app, paste a PNG into PowerPoint, drop a flat layered diagram (layers stacked as horizontal bands) into a technical document or report, or hand a Markdown summary to an AI. An agent manual and CLI let AI agents edit documents directly.

**Fully offline.** No accounts, tracking or network. Documents are local files (.archyscape, JSON) wherever you save them.

**Features:**
- Per-layer editing · tracing underlay · stacking (drag what's below and what sits on it follows)
- Relations across layers (runs on, located in, stored on…) — to any lower layer
- Impact analysis — into detail files too
- Isometric exploded view — zoom, pan, layer highlight
- Flow scenarios: ● record · parallel branches · speed · follow dot
- Detail files · tabs · move a zone into its own file
- Custom objects (CCTV, PLC… your own types)
- Rack U layout · tidy up
- Free-form attributes (IP, OS, owner) · open SSH/RDP/VNC/web (no passwords stored)
- Find (Ctrl+F) · import an asset list from CSV
- Export: HTML viewer · PNG/SVG · flat layered diagram · Markdown/JSON · hide IPs
- AI agent manual · CLI · reload on external change
- Korean and English

**Search terms (7, ≤30 chars each):**
infrastructure diagram · network diagram · server rack diagram · data center · architecture diagram · impact analysis · on-premises

> 검색어 원칙: 다른 제품 이름(Visio·draw.io 등) 넣지 않음(Store 정책), "오프라인"은 설명에만. 2–4주 뒤 웹판 Search Console 실제 검색어와 함께 조정.
