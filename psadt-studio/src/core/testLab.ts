export type TestKind = "install" | "uninstall" | "repair" | "detection";
export type TestOutcome = "pass" | "fail" | "warning" | "running" | "notRun";

export interface TestLabResult {
  kind: TestKind;
  outcome: TestOutcome;
  exitCode: number | null;
  message: string;
  output: string;
  ranAt: string;
}

const EXE = "Invoke-AppDeployToolkit.exe";

/**
 * Build the PowerShell that runs one deployment test against a built package
 * folder. The inner process exit code is surfaced via `exit $LASTEXITCODE`.
 */
export function buildTestScript(kind: TestKind, packageFolder: string): string {
  const folder = packageFolder.replace(/'/g, "''");
  if (kind === "detection") {
    return [
      "$ErrorActionPreference = 'Continue'",
      `$script = Join-Path '${folder}' 'SupportFiles\\Detection.ps1'`,
      "if (-not (Test-Path -LiteralPath $script)) { Write-Output 'Detection.ps1 not found. Build the package first.'; exit 2 }",
      "& $script",
      "exit $LASTEXITCODE",
    ].join("\n");
  }
  const deploymentType =
    kind === "install" ? "Install" : kind === "uninstall" ? "Uninstall" : "Repair";
  return [
    "$ErrorActionPreference = 'Continue'",
    `$exe = Join-Path '${folder}' '${EXE}'`,
    `if (-not (Test-Path -LiteralPath $exe)) { Write-Output '${EXE} not found. Build the package first.'; exit 2 }`,
    `& $exe -DeploymentType ${deploymentType} -DeployMode Silent`,
    "exit $LASTEXITCODE",
  ].join("\n");
}

/**
 * Map an exit code to a Test Lab outcome.
 */
export function interpretTestResult(kind: TestKind, exitCode: number): {
  outcome: TestOutcome;
  message: string;
} {
  if (kind === "detection") {
    if (exitCode === 0) return { outcome: "pass", message: "Detected (exit 0)." };
    if (exitCode === 2) return { outcome: "fail", message: "Detection script not found." };
    return { outcome: "warning", message: `Not detected (exit ${exitCode}).` };
  }
  if (exitCode === 0) return { outcome: "pass", message: "Completed successfully (exit 0)." };
  if (exitCode === 3010 || exitCode === 1641)
    return { outcome: "warning", message: `Success, reboot required (exit ${exitCode}).` };
  if (exitCode === 2) return { outcome: "fail", message: "Invoke-AppDeployToolkit.exe not found." };
  return { outcome: "fail", message: `Failed with exit code ${exitCode}.` };
}

export const TEST_DEFS: { kind: TestKind; label: string; hint: string }[] = [
  { kind: "install", label: "Run Install Test", hint: "Invoke-AppDeployToolkit.exe -DeploymentType Install -DeployMode Silent" },
  { kind: "uninstall", label: "Run Uninstall Test", hint: "Invoke-AppDeployToolkit.exe -DeploymentType Uninstall -DeployMode Silent" },
  { kind: "repair", label: "Run Repair Test", hint: "Invoke-AppDeployToolkit.exe -DeploymentType Repair -DeployMode Silent" },
  { kind: "detection", label: "Run Detection Test", hint: "Runs SupportFiles\\Detection.ps1 and checks exit 0" },
];
