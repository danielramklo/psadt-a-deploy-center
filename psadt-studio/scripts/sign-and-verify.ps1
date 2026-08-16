<#
.SYNOPSIS
    Code-signs PSADT Studio's own binaries after a Tauri build, verifies the
    signatures, and produces SHA-256 hashes.

.DESCRIPTION
    ASR-compatibility requirement: every binary that PSADT Studio ships must be
    Authenticode-signed with a real code-signing certificate (or Microsoft
    Artifact Signing) and timestamped. This script:
      1. Signs installer (.exe / .msi) and the main program .exe (+ helpers).
      2. Timestamps every signature.
      3. Verifies each signature and STOPS (exit 1) if any signing fails.
      4. Writes SHA256SUMS.txt for installer and main program.

    It does NOT use self-signed certificates as a production solution and it
    never touches Microsoft Defender or ASR settings.

.PARAMETER Thumbprint
    SHA-1 thumbprint of the code-signing certificate in the user/machine store.

.PARAMETER TimestampUrl
    RFC3161 timestamp server (default: DigiCert).

.PARAMETER Paths
    One or more files to sign. Defaults to the standard Tauri bundle outputs in
    src-tauri\target\release\bundle plus the main exe.

.EXAMPLE
    pwsh ./scripts/sign-and-verify.ps1 -Thumbprint ABC123... -Paths .\releases\PSADT-Studio-0.1.0-x64-setup.exe
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$Thumbprint,

    [string]$TimestampUrl = "http://timestamp.digicert.com",

    [string[]]$Paths
)

$ErrorActionPreference = "Stop"

function Resolve-SignTool {
    $candidates = @(
        "${env:ProgramFiles(x86)}\Windows Kits\10\bin\*\x64\signtool.exe",
        "${env:ProgramFiles}\Windows Kits\10\bin\*\x64\signtool.exe"
    )
    foreach ($c in $candidates) {
        $found = Get-ChildItem -Path $c -ErrorAction SilentlyContinue |
            Sort-Object FullName -Descending | Select-Object -First 1
        if ($found) { return $found.FullName }
    }
    throw "signtool.exe hittades inte. Installera Windows SDK."
}

if (-not $Paths -or $Paths.Count -eq 0) {
    Write-Host "Inga -Paths angivna. Ange installer/exe-filer som ska signeras." -ForegroundColor Yellow
    exit 2
}

$signtool = Resolve-SignTool
$failed = $false
$hashLines = @()

foreach ($path in $Paths) {
    if (-not (Test-Path -LiteralPath $path)) {
        Write-Host "[FEL] Saknas: $path" -ForegroundColor Red
        $failed = $true
        continue
    }

    Write-Host "Signerar $path ..." -ForegroundColor Cyan
    & $signtool sign /sha1 $Thumbprint /fd SHA256 /tr $TimestampUrl /td SHA256 $path
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[FEL] Signering misslyckades: $path" -ForegroundColor Red
        $failed = $true
        continue
    }

    & $signtool verify /pa /v $path | Out-Null
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[FEL] Verifiering misslyckades: $path" -ForegroundColor Red
        $failed = $true
        continue
    }

    $hash = (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash
    $hashLines += "{0}  {1}" -f $hash, (Split-Path $path -Leaf)
    Write-Host "[OK] Signerad och verifierad. SHA256=$hash" -ForegroundColor Green
}

if ($hashLines.Count -gt 0) {
    $outDir = Split-Path -Parent $Paths[0]
    $sumsPath = Join-Path $outDir "SHA256SUMS.txt"
    $hashLines | Set-Content -LiteralPath $sumsPath -Encoding UTF8
    Write-Host "SHA-256 skrivna till $sumsPath" -ForegroundColor Green
}

if ($failed) {
    Write-Host "Release STOPPAD: en eller flera filer kunde inte signeras/verifieras." -ForegroundColor Red
    exit 1
}

Write-Host "Alla egna binärer signerade, verifierade och hashade." -ForegroundColor Green
exit 0
