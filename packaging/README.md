# 패키징

배포 셋 — **NSIS 설치 파일**(GitHub 릴리스), **포터블 exe**, **MSIX**(Microsoft Store, 준비 중).
MSIX 방식은 같은 계정의 md-reader(`../md-reader/packaging`)를 그대로 따른다.

## 전제
- `cd src && npx tauri build` — 설치 파일과 릴리스 exe(`D:/build/archyscape/release/archyscape.exe`, `.cargo/config.toml` 의 target-dir. `_paths.ps1` 이 cargo 처럼 찾는다).
- MSIX 는 Windows SDK(`makeappx.exe`·`signtool.exe`).
- 산출물은 `packaging/build/`(gitignore).

## MSIX
```powershell
powershell -File packaging/pack-msix.ps1              # 미서명 → Store 업로드용(Microsoft 가 재서명)
powershell -File packaging/pack-msix.ps1 -Register    # 개발자 모드에서 인증서 없이 로컬 등록(시험)
powershell -File packaging/pack-msix.ps1 -Sign        # 자체 서명(관리자 PowerShell 로 인증서 신뢰 후 설치)
# Store 제출 — Partner Center 예약값으로:
powershell -File packaging/pack-msix.ps1 -IdentityName "<Identity Name>" -Publisher "CN=<Publisher ID>" -PublisherDisplay "<표시 이름>"
```
- Tauri 는 MSIX 를 만들지 않으므로 빌드된 exe 를 `makeappx` 로 감싼다. 매니페스트 `msix/AppxManifest.template.xml`: 풀 트러스트(`runFullTrust`), `.archyscape` 파일 연결, Application 하나(= 시작 메뉴 항목 하나).
- 버전은 `tauri.conf.json` → 4자리(`0.3.0.0`). exe 버전이 다르면 멈춘다(옛 exe 를 새 버전으로 싸는 사고 방지).
- 시험이 끝나면 `Get-AppxPackage SlnU.Archyscape | Remove-AppxPackage`.

자세한 Store 절차·확인 결과 → [`docs/deployment/microsoft-store.md`](../docs/deployment/microsoft-store.md).
