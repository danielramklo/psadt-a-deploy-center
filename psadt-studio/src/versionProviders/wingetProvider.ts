import type { VersionCheckResult } from "./index";

export async function checkWingetVersion(
  applicationName: string,
  currentVersion: string,
): Promise<VersionCheckResult> {
  try {
    const { runPowerShell } = await import("../services/tauriClient");
    const query = applicationName.replace(/'/g, "''");
    const result = await runPowerShell({
      script: `
$ErrorActionPreference = 'SilentlyContinue'
if (-not (Get-Command winget -ErrorAction SilentlyContinue)) { exit 2 }
$out = winget show --name '${query}' --accept-source-agreements 2>&1 | Out-String
$out
`,
      confirmed: true,
    });
    if (result.exitCode !== 0) {
      return empty(currentVersion, "winget");
    }
    const match = result.stdout.match(/Version:\s*([^\r\n]+)/i);
    const latest = match?.[1]?.trim();
    if (!latest) return empty(currentVersion, "winget");
    const updateAvailable = compareLoose(currentVersion, latest) < 0;
    return {
      currentVersion,
      latestKnownVersion: latest,
      updateAvailable,
      message: updateAvailable
        ? `Ny version hittad: ${latest}`
        : "Du har senaste kända version (winget)",
      source: "winget",
    };
  } catch {
    return empty(currentVersion, "winget");
  }
}

function empty(currentVersion: string, source: string): VersionCheckResult {
  return {
    currentVersion,
    latestKnownVersion: null,
    updateAvailable: false,
    message: "winget kunde inte användas.",
    source,
  };
}

function compareLoose(a: string, b: string): number {
  const pa = a.split(/[.\-]/).map((x) => parseInt(x, 10) || 0);
  const pb = b.split(/[.\-]/).map((x) => parseInt(x, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}
