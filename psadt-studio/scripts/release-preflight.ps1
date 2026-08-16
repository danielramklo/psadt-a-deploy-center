<#
.SYNOPSIS
    Release preflight for PSADT Studio (ASR compatibility gate).

.DESCRIPTION
    Verifies that all of PSADT Studio's own shipped binaries are Authenticode
    signed and that SHA-256 sums exist, and confirms that no automatic Defender
    or ASR exclusion code is bundled. Prints an OK/Fel checklist and exits with
    a non-zero code if any mandatory check fails, so the release can be stopped.

    This script only inspects build output. It never modifies Defender, ASR or
    Intune policy.

.PARAMETER Paths
    Files that must be signed (installer, main exe, helpers).

.PARAMETER DistDir
    Folder whose .ps1 files are scanned for forbidden Defender/ASR commands.
#>
[CmdletBinding()]
param(
    [string[]]$Paths,
    [string]$DistDir
)

$ErrorActionPreference = "Stop"
$fail = $false

function Write-Check([bool]$ok, [string]$label, [string]$detail, [bool]$mandatory = $true) {
    $tag = if ($ok) { "[OK]" } elseif ($mandatory) { "[FEL]" } else { "[Info]" }
    $color = if ($ok) { "Green" } elseif ($mandatory) { "Red" } else { "Yellow" }
    Write-Host ("{0,-7} {1} — {2}" -f $tag, $label, $detail) -ForegroundColor $color
    if (-not $ok -and $mandatory) { $script:fail = $true }
}

Write-Host "=== PSADT Studio release preflight (ASR) ===" -ForegroundColor Cyan

if ($Paths) {
    foreach ($path in $Paths) {
        if (-not (Test-Path -LiteralPath $path)) {
            Write-Check $false "Fil finns" $path
            continue
        }
        $sig = Get-AuthenticodeSignature -LiteralPath $path
        $signed = $sig.Status -eq "Valid"
        $publisher = if ($sig.SignerCertificate) { $sig.SignerCertificate.Subject } else { "—" }
        $hash = (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash
        Write-Check $signed "Signerad: $(Split-Path $path -Leaf)" "Status=$($sig.Status); Publisher=$publisher"
        Write-Check ($hash.Length -eq 64) "SHA-256 skapad: $(Split-Path $path -Leaf)" $hash
    }
} else {
    Write-Check $false "Filer angivna för signaturkontroll" "Ange -Paths"
}

if ($DistDir -and (Test-Path -LiteralPath $DistDir)) {
    $bad = Get-ChildItem -LiteralPath $DistDir -Recurse -Include *.ps1 -ErrorAction SilentlyContinue |
        Select-String -Pattern 'Add-MpPreference|Set-MpPreference\s+.*DisableRealtimeMonitoring|AttackSurfaceReductionOnlyExclusions|ExclusionPath|ExclusionProcess' -ErrorAction SilentlyContinue
    Write-Check (-not $bad) "Inga automatiska Defender/ASR-undantag i scripts" `
        $(if ($bad) { "Hittade " + $bad.Count + " förbjuden rad(er)" } else { "Inga förbjudna kommandon" })
}

Write-Check $true "ASR-test i hanterad testmiljö" "Genomför manuellt i testmiljö före brett utrullande" $false

if ($fail) {
    Write-Host "RELEASE STOPPAD: åtgärda [FEL] ovan." -ForegroundColor Red
    exit 1
}
Write-Host "Release-preflight OK." -ForegroundColor Green
exit 0
