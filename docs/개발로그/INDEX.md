# 개발로그 INDEX

최신순. **1 커밋(또는 PR) = 1 파일.** 상세는 각 파일 참조.

새 항목: `docs/개발로그/YYYY-MM-DD-NN-<slug>.md` 생성 + 이 파일의 해당 날짜 섹션(`## YYYY-MM-DD`, 없으면 새로) **상단**에 한 줄 추가. 링크는 **같은 폴더 상대 파일명만**.

<!-- 한 줄 형식: - [(NN) 제목(출처) — 무엇을 왜 · 핵심 파일·수치·함정 압축](파일명.md)

## 2026-12-08

- [(01) contact — 앱 전용 문의 메일 archy@ondolworks.com: `platform/contact.ts`(mailto·[Archyscape] 말머리)+테스트, 웹판 바닥글 문의/Contact 링크, 개인정보 처리방침 연락처 교체. vitest 491 · e2e:web 40 PASS](2026-12-08-01-contact.md)

## 2026-12-07

- [(02) Store 검색어 — 리스팅에 ko·en 각 7개(구성도·랙·장애 영향 분석·온프레미스), 다른 제품명 제외](2026-12-07-02-store-keywords.md)
- [(01) Store 제출 준비 — 무료 결정(사용자)·리스팅 0.4.0 계층도 반영·패키지 안 SSH/RDP/웹 열기 확인(셋 다 창 뜸)·Partner Center 예약값 기록·제출용 MSIX 0.4.0](2026-12-07-01-store-submit.md)

## 2026-12-06

- [(01) README 웹판 링크 · public 전환 — 저장소 공개(사용자 결정)·추적 파일 점검(비밀값 없음)·homepage/토픽, README 상단에 브라우저에서 써 보기(ko /ko/ · en /en/)](2026-12-06-01-readme-web-link.md)

## 2026-12-03

- [(02) release-0-4-0 — v0.4.0: 버전 동기(package·tauri·Cargo), 릴리스 노트 ko/en, 설치 파일·포터블·CLI, 태그·GitHub 릴리스. e2e RESULT=OK](2026-12-03-02-release-0-4-0.md)
- [(01) layered-view — 평면 계층도(적층형) 내보내기(이슈 #1): core/layered.ts 배치→그림 모델→SVG 문자열, 받침=placementLink·너비=얹힌 것 합·받침 없는 그룹은 테두리(식구 붙이기)·위가 빈 묶음은 격자 줄바꿈·건너뛴 레이어는 옅은 빈 칸·그 밖의 관계 선 기본 끔. 내보내기 › 이미지 대상 "계층도"(레이어 체크·관계 선·제목/범례). vitest 486(계층도 40) · e2e PASS 395 · e2e:web 통과](2026-12-03-01-layered-view.md)

## 2026-11-29

- [(01) seo-pages — 웹판 검색 노출 개편: 검색어 모양 제목·h1·설명(site.pageMeta), JSON-LD(WebApplication·TechArticle+Breadcrumb), og/twitter 카드(packaging/og 실제 화면 1200×630), 예시 이름 바꿈(URL 유지) + 새 예시 4종(방화벽 HA·VMware 클러스터·백업·전산실 배치도) "이 구성의 포인트", 예제 동적 import(첫 청크 500kB 경고 해소). vitest 446 · e2e:web 39/39](2026-11-29-01-seo-pages.md)

## 2026-11-17

- [(05) web-analytics — CSP 에 Cloudflare Web Analytics 비콘 허용 + 소개 문구](2026-11-17-05-web-analytics.md)

- [(04) naver-verify — 네이버 소유 확인 HTML 파일을 웹 빌드 루트에(site.SITE_VERIFICATION_FILES)](2026-11-17-04-naver-verify.md)

- [(03) web-live — archy.ondolworks.com 라이브 확인(페이지·헤더·헤드리스 앱), Pages Web Analytics 자동 삽입이 CSP 에 막힘 → 끄기, 허브 catalog live](2026-11-17-03-web-live.md)

- [(02) web-edition-w2 — 웹판 W2: /ko/·/en/ 앱+소개 본문(광고 칸)·루트 언어 이동·예제 4종(core/examples: 3티어·DR·42U 랙·망 분리) 랜딩(정적 글·레이어별 SVG·이 예제로 열기 ?example=)·sitemap hreflang·폰 안내·허브 catalog soon. vitest 390 · e2e:web 33/33 · e2e OK](2026-11-17-02-web-edition-w2.md)

- [(01) web-edition-w1 — 웹판 W1(archy.ondolworks.com): platform/webfs(File System Access 핸들 → 그 자리 저장·고친 시각), docio 브라우저 경로, 웹판 외부 변경 감시·beforeunload, 웹 접속 새 탭(core/endpoints.webUrl), build:web(site.ts: 메타·_headers CSP·404·robots·sitemap), e2e:web 20/20(CSP 위반 0). vitest 358 · e2e OK](2026-11-17-01-web-edition-w1.md)

## 2026-11-10

- [(08) public-prep — 공개 준비: docs 공개 유지(md-reader 방침), 이력 점검, MSIX 패키징(md-reader 기반, -Register 로컬 시험 OK), 개인정보 처리방침·Store 리스팅·스크린샷 ko/en, README 다듬기, ⑂→∥(맑은 고딕에 없음). vitest 349 · e2e OK(389)](2026-11-10-08-public-prep.md)
- [(07) release-0-3-0 — v0.3.0 로컬 설치 파일(버전 동기·relnotes ko+en·release\ 갱신). main push·태그·GitHub 릴리스. vitest 349 · cargo 14 · e2e OK(389)](2026-11-10-07-release-0-3-0.md)
- [(06) drift-above — 레이어 바 ⚙ 어긋남 숫자 → "어긋남 n" 글, ↑ 위에 만들기 ▾ 로 위 레이어 고르기(건너뛰면 레이어 종류 따라 — 물리 서버 → 서비스 레이어 컨테이너, core/anchor.aboveTypeOn·layersAbove). vitest 349 · e2e OK(389)](2026-11-10-06-drift-above.md)
- [(05) flow-branch — 시나리오 동시 갈래 Step.also(ADR 0002 추가 절): ● 기록 중 Shift+클릭 = 같은 출발점 갈래, 분해도 점 여러 개 동시, 편집 화면은 주 갈래 레이어 + 지도 ⑂n, 칩 ⑂n·갈래 목록 ✕, MD·CLI·매뉴얼. vitest 345 · e2e OK(385)](2026-11-10-05-flow-branch.md)
- [(04) layer-view-keep — 레이어 전환 시 화면 이동 재현 조사(지도·키·패널 관계 이동 모두 transform 같음 → 재현 순서 재문의), 분해도 두 번 누르기로 온 요소가 화면 밖이면 가운데(core/viewport.offscreen, ui/reveal). 회귀 e2e. vitest 331 · e2e OK(375)](2026-11-10-04-layer-view-keep.md)
- [(03) explode-follow — 분해도 확대 중 재생하면 점을 따라 화면 이동(core/bounds.followRect, useExplodeView.follow 는 viewBox 직접·vbRef 기준), 분해도 바·뷰어 "점 따라가기"(기본 켬, prefs followDot), 체크 후 포커스 놓기(Space 재생). vitest 329 · e2e OK(370)](2026-11-10-03-explode-follow.md)
- [(02) play-speed — 재생 배속 0.5·1·1.5·2×(core/speed, 타임라인 #bSpeed, prefs.json playSpeed 기억, 뷰어 #vSpeed localStorage). 이동·건너뛰기·쉼 모두 배속. vitest 327 · e2e OK(365)](2026-11-10-02-play-speed.md)
- [(01) viewer-explode — 내보낸 뷰어: 분해도 휠 확대·끌기·두 번 맞춤(앱과 공용 ui/useExplodeView), 재생 점(레이어·분해도, 도착해야 깜빡임). 흐름 점을 스토어와 뗀 ui/FlowRun(여러 점·배속·프레임 콜백). vitest 323 · e2e OK(361)](2026-11-10-01-viewer-explode.md)

## 2026-11-09

- [(04) help-tidy — 늘 깔린 설명(분해도 바·팔레트 내 개체·타임라인 캡션·여러 개 선택) → 공용 ? 말풍선(ui/Hint, body 포털). 관계 vs 연결 용어 설명. 지금 할 일(연결 중·기록 중)만 글로. vitest 323 · e2e OK(356)](2026-11-09-04-help-tidy.md)
- [(03) flow-record — 시나리오 ● 기록: 켜 두고 요소·연결·관계를 차례로 누르면 단계(분해도에서도, 선택 변화를 보고 잇는다), 새 시나리오는 바로 기록, Esc 끝, 칩 출발→도착. 옛 ＋ 단계·숨은 시작점 제거. vitest 323 · e2e OK(354)](2026-11-09-03-flow-record.md)
- [(02) link-any-below — 레이어 간 관계 대상을 아래 레이어 전부(레이어별 묶음, 같은 자리 요소 기본, 종류 자동 제안). 모델은 이미 허용 — 패널 UI 만 바로 아래로 막혀 있었다. vitest 316 · e2e OK(348)](2026-11-09-02-link-any-below.md)
- [(01) explode-fit — 분해도: 판을 내용 범위로·간격 = 판 깊이×0.62(위 판이 아래 요소를 덮던 것), 아이콘을 타일에 붙임, 올린 레이어만 또렷이, 휠 확대·끌어 이동·두 번 맞춤. 이미지·뷰어·흐름 점 공용 core/explode. vitest 311 · e2e OK](2026-11-09-01-explode-fit.md)

## 2026-11-07

- [(23) release-0-2-2 — v0.2.2: 자동 정리(▦ 안 정리·격자로)·끊는 선 이름·새 요소 자리. vitest 301 · cargo 14 · e2e OK(340)](2026-11-07-23-release-0-2-2.md)
- [(22) arrange — 자동 정리(▦ 안 정리: 구역·랙 안 격자+상자 맞춤, ▦ 격자로 정리: 고른 요소, 올라앉은 것 함께), 떼어 내기 끊은 선 이름 목록, 팔레트 "가운데"=지도·패널 뺀 빈 자리. 라이브러리 e2e 경쟁 고침. vitest 301 · e2e OK(340)](2026-11-07-22-arrange.md)
- [(21) release-0-2-1 — v0.2.1: 요소 패널 줄이기·긴 이름 넘침·영향 분석 결과 보이기·위 레이어 이름·IP 미리 채움. 자동 저장 e2e 타이밍 고침. vitest 296 · cargo 14 · e2e OK(336)](2026-11-07-21-release-0-2-1.md)
- [(20) panel-compact — 요소 패널: 영향 분석·↑ 위 레이어·삭제를 맨 위 한 줄, 빈 속성·접속·상세 파일은 칩. 긴 이름이 카드 밖으로 넘던 것(글자 수 13자) → clipPx(칸 px·글자 종류별 폭), 이미지·뷰어 포함 넘침 0. vitest 296 · e2e OK(336)](2026-11-07-20-panel-compact.md)
- [(19) review-3 — v0.2.0 3차 점검(성능·원칙·과제 6개 ○) + 수정 셋: 영향 분석 켜면 패널 맨 위로, 위 레이어 요소 이름 "서버 1 위 가상 머신"(번호), 접속 추가 시 속성 IP 로 호스트 채움. vitest 295 · e2e OK(332)](2026-11-07-19-review-3.md)
- [(18) release-0-2-0 — v0.2.0 첫 릴리스: 버전 단일원 0.2.0, releasenotes(ko+en), 고지 재생성, 설치 파일·포터블·CLI 를 GitHub 릴리스(비공개)에. vitest 293 · cargo 14 · e2e OK(331)](2026-11-07-18-release-0-2-0.md)
- [(17) walkthrough — 진행표 과제 6개를 처음 쓰는 사람처럼 따라가기(CDP·캡처) → 화면 맞춤이 지도·타임라인·뜬 패널을 피하게(fitPad, 지도가 UPS-1 을 덮던 것), 빈 호스트 안내. 2차 평가 문서·본인용 확인표, release\ 갱신. vitest 293 · e2e OK(331)](2026-11-07-17-walkthrough.md)
- [(16) cross-file — 상세 파일까지 영향 분석(걸린 상세 파일은 전체, 아래로 끝까지 — ADR 0004)·Ctrl+F 찾기·AI 컨텍스트 줄. core/crossImpact, useLinkedBundle. vitest 291 · e2e OK(331)](2026-11-07-16-cross-file.md)
- [(15) ui-tidy — 뜬 패널이 가리면 가로로 비키기(끄는 중엔 놓은 뒤), 캔버스 Tab/Shift+Tab 요소 차례·Enter 패널, 평소 안내는 ⓘ, 탭 끌어 순서, 스토리지 아이콘 디스크 모양. vitest 287 · e2e OK(324)](2026-11-07-15-ui-tidy.md)
- [(14) link-flow — "연결 파일"→상세 파일, 새 상세 파일 만들기(요소를 받침으로), 상세 파일로 떼어 내기(core/extract: 올라앉은 것까지·이용/업링크 제외, 경계 같은 레이어 선은 상자로 다시 잇기, 시나리오 정리), 찾을 수 없는 상세 파일 ↗ 빨간 점선. vitest 281 · e2e OK(317)](2026-11-07-14-link-flow.md)
- [(13) tab-recovery — 복구본 형식 recovery:2(저장 안 한 탭 전부, 지금 탭 먼저, 옛 형식 읽음), 복구하면 탭으로. 6차 계획·결정(상세 파일·떼어 내기 a+다시 잇기·상세 파일 전체 영향) TASKS. vitest 275 · e2e OK(306)](2026-11-07-13-tab-recovery.md)
- [(12) export-linked — 내보내기 "연결 파일 포함": ↗ 로 이어진 파일을 모아(core/bundle, 순환·없는 파일·40개 한도) AI 컨텍스트 하나로, 뷰어 HTML 에 함께 넣고 ↗ 로 들어가기·← 돌아오기·#file=. vitest 274 · e2e OK(302)](2026-11-07-12-export-linked.md)
- [(11) file-link — 요소에 다른 저장 파일 연결(`ref`, 폴더 기준 상대 경로) + ↗ 로 탭 열기 · 탭마다 되돌리기/저장 표시 · 경로 · Alt+←/Ctrl+Tab/Ctrl+W. ADR 0003. vitest 269 · e2e OK(292)](2026-11-07-11-file-link.md)
- [(10) chrome-slim — 속성 패널 고정/뜸(고를 때만, 캔버스 폭 그대로)·단축키 ?·레이어 설정 ⚙·팔레트 아이콘 막대·레이어 지도 끌어서 모서리/크기 두 가지/M·시나리오 없으면 단추 하나. vitest 255 · e2e OK(+26)](2026-11-07-10-chrome-slim.md)
- [(09) check-4 — 4차 수동 확인 6항목을 실제 OS 마우스·키보드로(창 크기·파일 대화상자·CP949 CSV·큰 문서 프레임) 전부 PASS. 레이어 지도 점 memo 는 효과 없어 버림](2026-11-07-09-check-4.md)
- [(08) handoff-4 — 4차 1–6 마무리: release\ 설치 파일·포터블·CLI 갱신, TASKS 4차 수동 확인 6항목. vitest 251 · cargo 14 · e2e OK](2026-11-07-08-handoff-4.md)
- [(07) onboarding — 첫 실행 안내(한 번, introDone)·빈 문서 안내(CSV/예제)·팔레트 클릭/Enter 로 가운데 넣기(ui/place.ts 공용)·아이콘 단추 aria-label 39곳. 점검 정정: blankDoc 은 이미 4레이어. vitest 251 · e2e OK · 실제 마우스 22 PASS](2026-11-07-07-onboarding.md)
- [(06) perf-scale — nodeById/linksFrom 색인(WeakMap)·요소별 memo·배율 0.35 아래 상자만·300개 넘으면 화면 밖 생략·분해도 400개 넘으면 타일만. 2,564개 끌기 82→33ms·레이어 전환 341→69ms. e2e 최근 파일 경쟁 조건 수정. vitest 250 · e2e 243 ×3](2026-11-07-06-perf-scale.md)
- [(05) find-import — Ctrl+F 찾기(이름·IP·속성, 레이어 이동·가운데)·CSV 가져오기(열 별칭·미리 보기·랙 안/앵커 위 자동 배치·갱신 병합·UTF-8/EUC-KR). 뷰어에 사전이 들어가는 함정(예시 IP 192.0.2.x). vitest 246 · cargo 14 · e2e OK](2026-11-07-05-find-import.md)
- [(04) grow-no-overlap — 커진 카드가 같은 부모 안 옆 카드를 덜 겹친 축으로 밀어냄(연쇄·위 요소 함께)·알림에 커짐/밀어냄. Panel→Canvas 순환 import 함정. vitest 235 · e2e OK](2026-11-07-04-grow-no-overlap.md)
- [(03) canvas-space — 레이어 지도·단계 목록 접기(기억)·작은 창 지도 240px·배율 0.75 아래 설명 글자 숨김(LOD). vitest 231 · e2e OK](2026-11-07-03-canvas-space.md)
- [(02) ux-polish — 파일 메뉴 Esc·관계 이름 사람 말(코드는 툴팁)·영향 분석 결과 패널 맨 위·접속 줄 너비·레이어 지도 이름 16자. e2e OK](2026-11-07-02-ux-polish.md)
- [(01) ux-review — 실제 마우스로 3차 항목 확인(24 PASS)·닐슨 10원칙 점검·규모 측정(scripts/perf.mjs: 2,500개 끌기 82ms)·경쟁 비교 → 4차 개선 순서 6단계](2026-11-07-01-ux-review.md)

## 2026-07-05
- [(01) export-html 복귀 카드 — .md/.html 내보내기 파이프라인 추가(MarkdownExporter/HtmlExporter). 검증 build 0/0](2026-07-05-01-export-html.md)
-->

## 2026-11-06
- [(06) handoff-3 — 3차 계획 마무리: 설치 파일·포터블·CLI(57KB, 영어 사전 포함) 갱신, e2e 212 × 3회 연속, 언어 기억 검사의 비동기 대기 보강](2026-11-06-06-handoff-3.md)
- [(05) notices — THIRD-PARTY-NOTICES 자동 생성(npm 런타임 6 + Rust 간접 포함 230, 전문 중복 제거, MPL-2.0 5개 따로, 카피레프트만이면 실패). 새 도구 없이 package-lock + cargo metadata. vitest 229](2026-11-06-05-notices.md)
- [(04) endpoints — 접속 정보(SSH·RDP·VNC·웹): 패널·우클릭 메뉴·더블클릭, Rust 가 다시 검사하고 셸 없이 실행(wt/ssh·mstsc·뷰어·explorer), VNC 뷰어 설정, 내보내기 IP 숨기기(redact). cargo 13 · vitest 224 · e2e 212](2026-11-06-04-endpoints.md)
- [(03) node-attrs — 자유 속성 키-값(attrs): 패널 입력·순서·📌 고정, 마우스 오버 툴팁·카드 아래 늘 표시·"항상 표시"(prefs), 이미지 범위·Markdown·CLI list·뷰어. vitest 216 · e2e 195](2026-11-06-03-node-attrs.md)
- [(02) anchor-grow — 아래 요소를 끌면 위에 놓인 요소가 따라옴(Shift = 혼자, 방향키 포함), 한 앵커에 여럿이면 격자 + 앵커 자동 확장(부모 그룹·아래 앵커로 연쇄), 일반 카드 크기 w·h. vitest 209 · e2e 183](2026-11-06-02-anchor-grow.md)
- [(01) i18n — 영어 UI: ko/en 사전(타입·테스트로 모양 일치), OS 언어 감지 + 파일 ▾ 언어(prefs.json), 영어 예제 문서, HTML 뷰어도 그 언어. 내보내기·CLI 는 한국어. vitest 196 · e2e 영어 화면 한글 0](2026-11-06-01-i18n.md)

## 2026-11-05
- [(12) agent-guide — MCP 대신(사용자 제안) AGENT-GUIDE.md + 의존성 없는 CLI(validate·summary·impact·list·new-id, 앱 core 공유) + 밖에서 바뀐 파일 다시 불러오기(mtime). 내보내기 › 에이전트 탭(lazy). vitest 184 · cargo 10 · e2e 152 PASS](2026-11-05-12-agent-guide.md)
- [(11) custom-library — 내 개체를 앱 상태 library.json 에도(편집기 체크, 새 개체 기본), 다른 문서 팔레트에 점선으로 나와 놓으면 종류 추가+요소 놓기, ✕ 로 빼기. 이름으로 맞춤. vitest 173 · e2e 142 PASS](2026-11-05-11-custom-library.md)
- [(10) html-viewer — 내보내기 › 뷰어: 파일 하나 HTML(레이어·분해도·관계·영향·흐름 재생, 읽기 전용·오프라인·# 링크). 앱 장면 재사용, vite IIFE 번들 ?raw 조립, </script 이스케이프. 헤드리스 Edge CDP e2e. vitest 166 · e2e 133 PASS](2026-11-05-10-html-viewer.md)
- [(09) rack-units — 랙 선택 시 패널 정면도(U1 아래·자동 배치·겹침 경고), 장비 시작 U·높이(겹치면 거절), 카드 U 배지, 랙을 떠나면 U 빠짐. 스키마 u·units 선택 필드. vitest 160 · e2e 123 PASS](2026-11-05-09-rack-units.md)
- [(08) step-reorder — 타임라인 칩 끌어서 순서 바꾸기(놓일 자리 표시)·고른 칩 안 ‹ › 버튼. 머리줄 ◀ ▶ 는 ⏮⏭ 와 헷갈려 칩 안으로. vitest 147 · e2e 115 PASS](2026-11-05-08-step-reorder.md)
- [(07) anchor-drift — 관계는 있는데 앵커 위에 없는 요소를 주황 점선·안내선·패널로 알리고 '앵커에 맞추기'(위에 놓인 요소도 따라옴)·'모두 맞추기'(아래 레이어부터). 자리 관계는 우선순위 하나. AI 내보내기에 주의 절. vitest 145 · e2e 109 PASS](2026-11-05-07-anchor-drift.md)
- [(06) image-export — 내보내기 › 이미지: 레이어·분해도 SVG/PNG 저장·PNG 클립보드 복사, 늘 밝은 테마, 스타일 인라인·심볼 포함. 실제 파워포인트 렌더로 확인 — paint-order 무시로 글자가 가려지던 것 두 겹으로 해결. Rust base64 바이너리 쓰기. vitest 133 · cargo 9 · e2e 100 PASS](2026-11-05-06-image-export.md)
- [(05) recent-autosave — 파일 메뉴 최근 파일 8개, 15초 자동 저장은 앱 데이터 폴더 복구본(사용자 파일 안 덮음)·다음 시작 때 복구/버리기, 제안 중엔 복구본 보호. 상태 파일은 이름 화이트리스트 Rust 커맨드, e2e 는 ARCHYSCAPE_STATE_DIR. vitest 126 · cargo 7 · e2e 89 PASS](2026-11-05-05-recent-autosave.md)
- [(04) osdrag-check — 실제 마우스 점검이 들쭉날쭉: 창이 뒤에 있어 입력 미도달(앱 결함 아님) → 창 앞으로·OK/FAIL/NOINPUT 구분. dragDropEnabled=true 임시 빌드로 원인 재확인(dragover/drop 없음)](2026-11-05-04-osdrag-check.md)
- [(03) custom-object — 팔레트 '내 개체': 이름·아이콘/글자·동작 기준 종류로 만들어 끌어 놓기, 고치면 즉시 반영·삭제 시 기본 종류로, 패널에서 종류 바꾸기. 스키마는 선택 필드(types·custom)만 추가, 0.1 유지. vitest 119 · e2e 74 PASS](2026-11-05-03-custom-object.md)
- [(02) palette-dnd — 설치본에서 팔레트 끌어 놓기가 금지 표시로 막힘: Tauri dragDropEnabled 기본 true 가 WebView2 HTML5 DnD 를 가로챔 → false. 설정 테스트 + 실제 OS 마우스 점검 스크립트(osdrag.mjs)](2026-11-05-02-palette-dnd.md)
- [(01) multi-select — Ctrl+클릭·Shift 사각형 고르기, 묶음 이동, 복사/잘라내기/붙여넣기/복제(다른 레이어엔 같은 자리), 방향키, 정렬·분배, Ctrl+A. vitest 100 · e2e 62 PASS](2026-11-05-01-multi-select.md)

## 2026-11-04
- [(07) anchor-snap — 아래 요소 위에 놓으면 스냅+관계(옮겨 심기·중복 방지), 참조 레이어 선택, Alt 들여다보기, 위 레이어에 만들기, Shift 자유 배치. vitest 85 · e2e 50 PASS](2026-11-04-07-anchor-snap.md)
- [(06) release-build — NSIS 설치 파일(사용자 단위·ko/en)·.archyscape 파일 연결·THIRD-PARTY-NOTICES·README 시작하기. 1.22 MiB, e2e 37 PASS, 수동 확인 5항목](2026-11-04-06-release-build.md)
- [(05) file-io — Rust 원자적 쓰기·BOM 처리, 파일 메뉴(새로·예제·열기·저장·다른 이름), 닫기 전 확인, 창 제목 변경 점, 내보내기 파일. cargo test 4 · vitest 71 · e2e 37 PASS](2026-11-04-05-file-io.md)
- [(04) layer-nav — 지도형 네비게이터·아이소 분해도·흐름 재생(편집/분해도)·타임라인 단계 기록. e2e 28 PASS](2026-11-04-04-layer-nav.md)
- [(03) editor-canvas — 자체 SVG 편집기(팬/줌·드래그+자동 소속·드롭·연결·크기 조절)·패널·zustand 스토어·undo/redo(입력 묶음)·키맵. vitest 65 · e2e 14 PASS](2026-11-04-03-editor-canvas.md)
- [(02) doc-model — app/core 순수 로직(스키마 타입·라우팅·투영·영향 분석·시나리오·검증/파싱·편집 명령·undo) + vitest 53건](2026-11-04-02-doc-model.md)
- [(01) bootstrap — Tauri 2 + React 19 골격(Queuey 구조), ADR 0001 자체 SVG 렌더러 · 0002 스키마 archyscape/0.1, 아이콘, CDP e2e. 빌드 경고 0 · e2e OK](2026-11-04-01-bootstrap.md)
