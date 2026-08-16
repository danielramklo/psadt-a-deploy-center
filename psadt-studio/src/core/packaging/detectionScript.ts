import type { DetectionRule } from "../../types/packagingAnalysis";

export interface DetectionScriptInput {
  appName: string;
  installFolder: string;
  /** Known main EXE name, if confirmed after a test install. */
  knownMainExe?: string;
}

/**
 * Generate a PowerShell detection script for Intune Win32 / SCCM custom
 * detection. We keep it deliberately conservative: when the main EXE is not
 * known, detect on the install folder and flag it for verification.
 */
export function generateDetectionScript(input: DetectionScriptInput): string {
  const installPath = input.installFolder.replace(
    "$env:ProgramFiles",
    "$env:ProgramFiles",
  );

  if (input.knownMainExe) {
    return `# Detection: ${input.appName}
# Verifierad mot huvud-EXE: ${input.knownMainExe}
$ExePath = Join-Path "${installPath}" "${input.knownMainExe}"

if (Test-Path -LiteralPath $ExePath) {
    Write-Output "Installed"
    exit 0
}

exit 1
`;
  }

  return `# Detection: ${input.appName}
# OBS: Huvud-EXE är inte känd före testinstallation.
# Detta script detekterar på installationsmappen. Verifiera och byt gärna
# till exakt EXE-sökväg efter att du kört paketet i Sandbox.
$InstallPath = "${installPath}"

if (Test-Path -LiteralPath $InstallPath) {
    Write-Output "Installed"
    exit 0
}

exit 1
`;
}

export function detectionRulesSummary(rules: DetectionRule[]): string[] {
  return rules.map((r) => {
    const verify = r.mustVerifyAfterTest ? " (måste verifieras efter testinstallation)" : "";
    return `${detectionTypeLabel(r.type)}: ${r.value}${verify}`;
  });
}

export function detectionTypeLabel(type: DetectionRule["type"]): string {
  switch (type) {
    case "file":
      return "Fil finns";
    case "folder":
      return "Mapp finns";
    case "registry":
      return "Registernyckel";
    case "msiProductCode":
      return "MSI ProductCode";
    case "script":
      return "Custom script";
    default:
      return type;
  }
}
