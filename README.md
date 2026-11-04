<div align="center">

# Archyscape

*레이어로 쌓아 보는 온프레미스 인프라 아키텍처 디자인 툴*

</div>

## 왜

인프라 구성도는 보통 그림 한 장이라 "이 서비스는 어느 VM에서, 그 VM은 어느 호스트·랙·전산실에서 도는가"를 따라가기 어렵습니다. Archyscape는 **건물 → 장비 → 가상화 → 서비스**를 같은 좌표의 레이어로 겹쳐 그리고, 레이어 사이 관계를 모델로 저장합니다. 그래서 그림이 곧 데이터가 됩니다.

## 주요 기능

- 무한 캔버스 + 드래그 앤 드롭 팔레트(구역·네트워크·서버/랙/UPS·가상화·소프트웨어)
- 레이어별 편집, 아래 레이어 비춰 보기
- 게임 지도 같은 레이어 네비게이터, 전체 레이어 분해도(아이소메트릭)
- 영향 분석: "UPS-1이 멈추면 어떤 서비스가 멈추나?"
- 흐름 시나리오 재생: 패킷·데이터가 레이어를 오가며 이동
- AI용 내보내기(Markdown 요약 · JSON 원본)
- 오프라인·로컬 파일(`.archyscape`)

## 시작하기

개발 중(v0.1 이전). 빌드는 아래 "개발"을 참고하세요.

## 개발

```powershell
cd src
npm install
npm run tauri dev     # 앱 실행
npm test              # 단위 테스트
```

## 라이선스

MIT © 2026 slnu21

---

<div align="center">

## English

*Layered on-premises infrastructure architecture diagrams*

</div>

## Why

Infrastructure diagrams are usually a single picture, so it's hard to trace which VM a service runs on, and which host, rack and server room that VM lives in. Archyscape stacks **building → equipment → virtualization → services** as layers sharing one coordinate space and stores the relationships between layers as a model — the drawing is the data.

## Features

- Infinite canvas with a drag-and-drop palette (zones, network, servers/racks/UPS, virtualization, software)
- Per-layer editing with the layer below shown as a tracing underlay
- Game-map style layer navigator and an isometric exploded view of all layers
- Impact analysis: "what stops if UPS-1 fails?"
- Flow scenario playback across layers
- AI-ready export (Markdown summary, JSON source)
- Offline, local files (`.archyscape`)

## Getting started

Pre-release. See Development.

## Development

```powershell
cd src
npm install
npm run tauri dev
npm test
```

## License

MIT © 2026 slnu21
