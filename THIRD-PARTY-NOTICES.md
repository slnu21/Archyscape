# Third-Party Notices — Archyscape

Archyscape는 아래 오픈소스 구성 요소를 사용합니다. 모두 permissive 라이선스입니다.
Archyscape uses the following open-source components, all under permissive licenses.

## 프런트엔드 (런타임 번들) / Frontend (bundled)

| 패키지 | 버전 | 라이선스 |
|---|---|---|
| react | 19.3.1 | MIT |
| react-dom | 19.3.1 | MIT |
| scheduler | 0.28.0 | MIT |
| zustand | 5.0.16 | MIT |
| @tauri-apps/api | 2.12.4 | Apache-2.0 OR MIT |
| @tauri-apps/plugin-dialog | 2.8.4 | MIT OR Apache-2.0 |

## 데스크톱 셸 (Rust, 직접 의존) / Desktop shell (Rust, direct)

| 크레이트 | 라이선스 |
|---|---|
| tauri 2.12 | Apache-2.0 OR MIT |
| tauri-plugin-dialog 2 | Apache-2.0 OR MIT |
| serde 1 | MIT OR Apache-2.0 |
| serde_json 1 | MIT OR Apache-2.0 |

Rust 간접 의존성 전체 목록은 공개(1.0) 전에 `cargo about` 등으로 생성해 이 파일에 덧붙입니다.
The full list of transitive Rust dependencies will be generated (e.g. with `cargo about`) before the public 1.0 release.

## 아이콘 / Icons

앱 안의 장비·소프트웨어 아이콘과 앱 아이콘은 Archyscape를 위해 직접 그린 것입니다(MIT, 이 저장소와 같은 라이선스).
All equipment/software icons and the app icon were drawn for Archyscape (MIT, same as this repository).
