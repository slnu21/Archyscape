<#
  Archyscape MSIX packaging (md-reader packaging/pack-msix.ps1 based).
  - Default : unsigned .msix (Microsoft Store upload; the Store re-signs it).
  - -Sign   : self-signed for LOCAL install/testing (.pfx/.cer + signtool).
  - -Register : register the staged folder as a loose package (needs Windows Developer Mode, no cert).
                Remove later with: Get-AppxPackage *Archyscape* | Remove-AppxPackage
  Prereq: release exe already built via `npx tauri build --no-bundle` (or `npx tauri build`). Windows SDK (makeappx/signtool).

  Usage:
    powershell -File packaging/pack-msix.ps1                    # unsigned (Store upload)
    powershell -File packaging/pack-msix.ps1 -Register          # local test without a certificate
    powershell -File packaging/pack-msix.ps1 -Sign              # self-signed (local test, admin to trust the cert)
    # Store submission (identity from Partner Center):
    powershell -File packaging/pack-msix.ps1 -IdentityName "<Package Identity Name>" -Publisher "CN=<Publisher ID>" -PublisherDisplay "<Display>"

  (ASCII-only on purpose so it runs under both Windows PowerShell 5.1 and PowerShell 7.)
#>
[CmdletBinding()]
param(
  [string]$Publisher = "CN=SlnU",
  [string]$IdentityName = "SlnU.Archyscape",
  [string]$PublisherDisplay = "SlnU",
  [switch]$Sign,
  [switch]$Register
)
$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "_paths.ps1")

$root  = Split-Path -Parent $PSScriptRoot
$rel   = Get-CargoReleaseDir (Join-Path $root "src\src-tauri")
$icons = Join-Path $root "src\src-tauri\icons"
$out   = Join-Path $PSScriptRoot "build"
$stage = Join-Path $out "stage"

# 1) app exe (Cargo bin name)
$exe = Join-Path $rel "archyscape.exe"
if (-not (Test-Path $exe)) { throw "Release exe not found. Run 'npx tauri build --no-bundle' first. ($rel)" }
$exeName = Split-Path $exe -Leaf

# 2) version (tauri.conf -> 4-part); read as UTF-8
$conf = [System.IO.File]::ReadAllText((Join-Path $root "src\src-tauri\tauri.conf.json"), [System.Text.Encoding]::UTF8) | ConvertFrom-Json
$ver3 = $conf.version
$ver4 = "$ver3.0"
Assert-ExeVersion -Exe $exe -Expected $ver3

# 3) SDK tools
$makeappx = (Get-ChildItem "C:\Program Files (x86)\Windows Kits\10\bin\*\x64\makeappx.exe" -ErrorAction SilentlyContinue |
  Sort-Object FullName -Descending | Select-Object -First 1).FullName
if (-not $makeappx) { throw "makeappx.exe not found (install Windows SDK)." }
$signtool = Join-Path (Split-Path $makeappx) "signtool.exe"

# 4) stage (a registered loose package locks its folder -- unregister first)
if ($Register) { Get-AppxPackage -Name $IdentityName -ErrorAction SilentlyContinue | Remove-AppxPackage -ErrorAction SilentlyContinue }
if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
New-Item -ItemType Directory -Force -Path (Join-Path $stage "Assets") | Out-Null
Copy-Item $exe (Join-Path $stage $exeName)
foreach ($n in @("StoreLogo.png","Square44x44Logo.png","Square71x71Logo.png","Square150x150Logo.png")) {
  Copy-Item (Join-Path $icons $n) (Join-Path $stage "Assets\$n")
}

# 5) manifest (template is UTF-8)
$tpl = [System.IO.File]::ReadAllText((Join-Path $PSScriptRoot "msix\AppxManifest.template.xml"), [System.Text.Encoding]::UTF8)
$manifest = $tpl.Replace("@EXE@", $exeName).Replace("@VERSION@", $ver4).Replace("@PUBLISHER@", $Publisher).Replace("@IDENTITY_NAME@", $IdentityName).Replace("@PUBLISHER_DISPLAY@", $PublisherDisplay)
[System.IO.File]::WriteAllText((Join-Path $stage "AppxManifest.xml"), $manifest, (New-Object System.Text.UTF8Encoding($false)))

# 6) pack
$msix = Join-Path $out ("Archyscape_" + $ver3 + "_x64.msix")
& $makeappx pack /o /d $stage /p $msix
if ($LASTEXITCODE -ne 0) { throw "makeappx failed ($LASTEXITCODE)" }
Write-Host "MSIX created: $msix" -ForegroundColor Green
Write-Host "  exe=$exeName version=$ver4 identity=$IdentityName publisher=$Publisher"

# 7a) loose registration for local testing (Developer Mode)
if ($Register) {
  Add-AppxPackage -Register (Join-Path $stage "AppxManifest.xml")
  $p = Get-AppxPackage -Name $IdentityName
  Write-Host "Registered: $($p.PackageFamilyName)  (launch: explorer.exe shell:AppsFolder\$($p.PackageFamilyName)!Archyscape)" -ForegroundColor Green
}

# 7b) optional: self-sign for local install
if ($Sign) {
  $cert = New-SelfSignedCertificate -Type Custom -Subject $Publisher `
    -KeyUsage DigitalSignature -FriendlyName "Archyscape Dev Signing" `
    -CertStoreLocation "Cert:\CurrentUser\My" `
    -TextExtension @("2.5.29.37={text}1.3.6.1.5.5.7.3.3", "2.5.29.19={text}")
  $pfx = Join-Path $out "archyscape-dev.pfx"
  $cer = Join-Path $out "archyscape-dev.cer"
  $pw  = ConvertTo-SecureString -String "archyscape" -Force -AsPlainText
  Export-PfxCertificate -Cert $cert -FilePath $pfx -Password $pw | Out-Null
  Export-Certificate   -Cert $cert -FilePath $cer | Out-Null
  & $signtool sign /fd SHA256 /f $pfx /p "archyscape" $msix
  if ($LASTEXITCODE -ne 0) { throw "signtool failed ($LASTEXITCODE)" }
  Write-Host "Signed. To install locally, run in an ADMIN PowerShell:" -ForegroundColor Green
  Write-Host "  Import-Certificate -FilePath `"$cer`" -CertStoreLocation Cert:\LocalMachine\TrustedPeople"
  Write-Host "  Add-AppxPackage -Path `"$msix`""
}
