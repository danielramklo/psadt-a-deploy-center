import type { PackageAction } from "../types/actions";
import type { DetectionRule } from "../types/detection";
import type { PsadtStudioPackage } from "../types/package";
import { registryDetectionKey } from "../types/registryTracking";
import { renderCommentBlock } from "./scriptComments";

function psQuote(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

function ensureInstallerFileName(
  fileName: string,
  extension: ".msi" | ".exe" | ".msp",
  actionLabel: string,
): string {
  const trimmed = fileName.trim();
  if (!trimmed) {
    throw new Error(`${actionLabel}: installer file name is required.`);
  }
  if (trimmed.toLowerCase() === "files") {
    throw new Error(`${actionLabel}: installer file must be a file, not the Files folder.`);
  }
  if (!trimmed.toLowerCase().endsWith(extension)) {
    throw new Error(`${actionLabel}: expected ${extension} installer, got "${trimmed}".`);
  }
  return trimmed;
}

function filesPath(fileName: string): string {
  const safe = fileName.replace(/\\/g, "\\\\");
  return `$($adtSession.DirFiles)\\${safe}`;
}

function logLine(message: string): string {
  return `Write-ADTLogEntry -Message ${psQuote(message)} -Severity 1`;
}

/** Split a raw argument string into tokens, respecting simple quoting. */
function tokenizeArgs(raw: string): string[] {
  const matches = raw.match(/"[^"]*"|'[^']*'|\S+/g) ?? [];
  return matches.map((t) => t.replace(/^['"]|['"]$/g, "")).filter(Boolean);
}

/** Render a PowerShell array literal of quoted tokens: 'a', 'b'. */
function quotedList(tokens: string[]): string {
  return tokens.map(psQuote).join(", ");
}

function isMspFile(fileName: string): boolean {
  return fileName.trim().toLowerCase().endsWith(".msp");
}

function phaseMsiAction(phase: ScriptPhase): "Install" | "Uninstall" | "Repair" {
  return phase === "uninstall" ? "Uninstall" : phase === "repair" ? "Repair" : "Install";
}

function registryTypeParam(valueType: string): string {
  const map: Record<string, string> = {
    String: "String",
    ExpandString: "ExpandString",
    DWord: "DWord",
    QWord: "QWord",
    MultiString: "MultiString",
    Binary: "Binary",
  };
  return map[valueType] ?? "String";
}

export type ScriptPhase = "install" | "uninstall" | "repair";

export function generateActionCode(
  action: PackageAction,
  phase: ScriptPhase = "install",
): string {
  if (!action.enabled) {
    return `# [Disabled] ${action.label}\n`;
  }

  const header = [
    "",
    `# --- ${action.label} (${action.type}) ---`,
    logLine(`Executing: ${action.label}`),
  ].join("\n");

  let body = "";

  switch (action.type) {
    case "installMsi": {
      // MSP patch files use a dedicated cmdlet.
      if (isMspFile(action.fileName)) {
        const mspFile = ensureInstallerFileName(action.fileName, ".msp", action.label);
        const parts = [
          `$MspFile = ${psQuote(mspFile)}`,
          "$MspPath = Join-Path -Path $adtSession.DirFiles -ChildPath $MspFile",
          "if (-not (Test-Path -LiteralPath $MspPath)) {",
          "    throw \"MSP file not found: $MspPath\"",
          "}",
          "if ([System.IO.Path]::GetExtension($MspPath) -ne '.msp') {",
          "    throw \"Invalid MSP file extension: $MspPath\"",
          "}",
          "Start-ADTMspProcess -FilePath $MspPath",
        ];
        body = parts.join("\n");
        break;
      }

      const msiAction = phaseMsiAction(phase);
      const productCode = action.productCode.trim();
      const hasFile = Boolean(action.fileName.trim());

      // CRITICAL: never emit both -FilePath and -ProductCode in the same call.
      // Install references the MSI file; uninstall/repair prefer the ProductCode
      // when available, otherwise fall back to the file.
      const useProductCode =
        (msiAction === "Uninstall" || msiAction === "Repair") && Boolean(productCode);

      const parts = ["Start-ADTMsiProcess", `-Action ${psQuote(msiAction)}`];
      if (useProductCode) {
        parts.push(`-ProductCode ${psQuote(productCode)}`);
      } else if (hasFile) {
        const msiFile = ensureInstallerFileName(action.fileName, ".msi", action.label);
        const args = [...parts];
        // Split user-provided extra arguments: MSI PROPERTY=VALUE tokens become
        // -AdditionalArgumentList; explicit switches become -ArgumentList override.
        const tokens = tokenizeArgs(action.additionalParameters);
        const propertyTokens = tokens.filter((t) => /^[A-Za-z0-9_]+=/.test(t));
        const switchTokens = tokens.filter((t) => /^[/-]/.test(t));
        if (switchTokens.length) {
          args.push(`-ArgumentList ${quotedList(switchTokens)}`);
        }
        if (propertyTokens.length) {
          args.push(`-AdditionalArgumentList ${quotedList(propertyTokens)}`);
        }
        if (action.repairFromSource && msiAction === "Repair") {
          args.push("-RepairFromSource");
        }
        body = [
          `$MsiFile = ${psQuote(msiFile)}`,
          "$MsiPath = Join-Path -Path $adtSession.DirFiles -ChildPath $MsiFile",
          "if (-not (Test-Path -LiteralPath $MsiPath)) {",
          "    throw \"MSI file not found: $MsiPath\"",
          "}",
          "if ([System.IO.Path]::GetExtension($MsiPath) -ne '.msi') {",
          "    throw \"Invalid MSI file extension: $MsiPath\"",
          "}",
          `${args.join(" ")} -FilePath $MsiPath`,
        ].join("\n");
        break;
      } else if (productCode) {
        if (msiAction === "Install") {
          throw new Error(
            `${action.label}: MSI install requires an explicit .msi file name.`,
          );
        }
        // No file available at all — ProductCode is the only reference we have.
        parts.push(`-ProductCode ${psQuote(productCode)}`);
      } else {
        throw new Error(
          `${action.label}: MSI action requires either a valid .msi file name or ProductCode.`,
        );
      }

      // Transforms only apply to ProductCode/file one-line fallback paths.
      if (!useProductCode && action.transforms.trim()) {
        parts.push(`-Transforms ${psQuote(action.transforms.trim())}`);
      }

      // Split user-provided extra arguments: MSI PROPERTY=VALUE tokens become
      // -AdditionalArgumentList; explicit switches become -ArgumentList override.
      const tokens = tokenizeArgs(action.additionalParameters);
      const propertyTokens = tokens.filter((t) => /^[A-Za-z0-9_]+=/.test(t));
      const switchTokens = tokens.filter((t) => /^[/-]/.test(t));
      if (switchTokens.length) {
        parts.push(`-ArgumentList ${quotedList(switchTokens)}`);
      }
      if (propertyTokens.length) {
        parts.push(`-AdditionalArgumentList ${quotedList(propertyTokens)}`);
      }

      if (action.repairFromSource && msiAction === "Repair") {
        parts.push("-RepairFromSource");
      }
      body = parts.join(" ");
      break;
    }
    case "installExe": {
      const exeFile = ensureInstallerFileName(action.fileName, ".exe", action.label);
      const parts = ["Start-ADTProcess", "-FilePath $ExePath"];
      const argTokens = tokenizeArgs(action.silentArguments);
      if (argTokens.length === 0) {
        throw new Error(
          `${action.label}: silent install arguments are required for EXE installers.`,
        );
      }
      if (argTokens.length) {
        parts.push(`-ArgumentList ${quotedList(argTokens)}`);
      }
      if (action.workingDirectory.trim()) {
        parts.push(`-WorkingDirectory ${psQuote(action.workingDirectory.trim())}`);
      }
      if (action.waitForChildProcesses) {
        parts.push("-WaitForChildProcesses");
      }
      body = [
        `$ExeFile = ${psQuote(exeFile)}`,
        "$ExePath = Join-Path -Path $adtSession.DirFiles -ChildPath $ExeFile",
        "if (-not (Test-Path -LiteralPath $ExePath)) {",
        "    throw \"EXE file not found: $ExePath\"",
        "}",
        "if ([System.IO.Path]::GetExtension($ExePath) -ne '.exe') {",
        "    throw \"Invalid EXE file extension: $ExePath\"",
        "}",
        parts.join(" "),
      ].join("\n");
      break;
    }
    case "runPowerShell": {
      const script = action.scriptPath.trim()
        ? filesPath(action.scriptPath.trim())
        : psQuote("");
      body = [
        "Start-ADTProcess",
        "-FilePath (Get-ADTPowerShellProcessPath)",
        `-ArgumentList ${psQuote(`-ExecutionPolicy Bypass -File ${action.scriptPath} ${action.arguments}`.trim())}`,
      ].join(" ");
      void script;
      break;
    }
    case "copyFile":
      body = [
        "Copy-ADTFile",
        `-Path ${filesPath(action.sourceFileName)}`,
        `-Destination ${psQuote(action.destinationPath)}`,
        action.overwrite ? "-Overwrite" : "",
      ]
        .filter(Boolean)
        .join(" ");
      break;
    case "copyFolder":
      body = [
        "Copy-ADTFile",
        `-Path ${filesPath(action.sourceFolderName)}`,
        `-Destination ${psQuote(action.destinationPath)}`,
        action.recurse ? "-Recurse" : "",
      ]
        .filter(Boolean)
        .join(" ");
      break;
    case "createFolder":
      body = `New-ADTFolder -Path ${psQuote(action.path)}`;
      break;
    case "deleteFile":
      body = `Remove-ADTFile -Path ${psQuote(action.path)}`;
      break;
    case "deleteFolder":
      body = [
        "Remove-ADTFolder",
        `-Path ${psQuote(action.path)}`,
        action.recurse ? "-Recurse" : "",
      ]
        .filter(Boolean)
        .join(" ");
      break;
    case "setRegistry":
      body = [
        "Set-ADTRegistryKey",
        `-Key ${psQuote(action.key)}`,
        action.name ? `-Name ${psQuote(action.name)}` : "",
        `-Value ${psQuote(action.value)}`,
        `-Type ${registryTypeParam(action.valueType)}`,
        action.wow6432Node ? "-Wow6432Node" : "",
      ]
        .filter(Boolean)
        .join(" ");
      break;
    case "removeRegistry":
      body = [
        "Remove-ADTRegistryKey",
        `-Key ${psQuote(action.key)}`,
        action.name ? `-Name ${psQuote(action.name)}` : "",
        action.recurse ? "-Recurse" : "",
      ]
        .filter(Boolean)
        .join(" ");
      break;
    case "stopProcess":
      body = [
        `$processes = Get-ADTRunningProcesses -Name ${psQuote(action.processName)}`,
        "foreach ($proc in $processes) {",
        `    Stop-Process -Id $proc.Id${action.force ? " -Force" : ""} -ErrorAction SilentlyContinue`,
        "}",
      ].join("\n");
      break;
    case "closeApplication":
      body = [
        "Show-ADTInstallationPrompt",
        `-Message ${psQuote(action.promptMessage)}`,
        "-Icon Information",
        "-Button OK",
      ].join(" ");
      break;
    case "createShortcut":
      body = [
        "New-ADTShortcut",
        `-TargetPath ${psQuote(action.targetPath)}`,
        `-ShortcutPath ${psQuote(action.shortcutPath)}`,
        action.arguments
          ? `-Arguments ${psQuote(action.arguments)}`
          : "",
        action.iconLocation
          ? `-IconLocation ${psQuote(action.iconLocation)}`
          : "",
      ]
        .filter(Boolean)
        .join(" ");
      break;
    case "removeShortcut":
      body = `Remove-ADTFile -Path ${psQuote(action.shortcutPath)}`;
      break;
    case "startService":
      body = `Start-ADTServiceAndDependencies -Name ${psQuote(action.name)}`;
      break;
    case "stopService":
      body = `Stop-ADTServiceAndDependencies -Name ${psQuote(action.name)}`;
      break;
    case "customPowerShell":
      body = action.code;
      break;
    default:
      body = `# Unsupported action type`;
  }

  return `${header}\n${body}\n`;
}

function phaseTitle(phase: ScriptPhase): string {
  return phase === "install"
    ? "Install Actions"
    : phase === "uninstall"
      ? "Uninstall Actions"
      : "Repair Actions";
}

function phaseLogVerb(phase: ScriptPhase): string {
  return phase === "install" ? "install" : phase === "uninstall" ? "uninstall" : "repair";
}

/**
 * Generate ONLY the executable body for a phase (no banner). Used both for the
 * suggested-command preview in the UI and as the automatic content injected
 * into Invoke-AppDeployToolkit.ps1. Returns valid PowerShell or `#`-commented
 * lines exclusively.
 */
export function suggestPhaseScript(
  phase: ScriptPhase,
  actions: PackageAction[],
): string {
  const enabled = actions.filter((a) => a.enabled);
  if (enabled.length === 0) {
    return commentNoActions(phase);
  }
  const lines = [
    logLine(`Executing ${phaseLogVerb(phase)} action.`),
    ...enabled.map((action) => generateActionCode(action, phase)),
  ];
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

function commentNoActions(phase: ScriptPhase): string {
  return `# No ${phaseLogVerb(phase)} actions configured.`;
}

/**
 * Generate a full phase section with a SAFE comment banner. Every non-code line
 * is `#`-prefixed via renderCommentBlock — no raw support text is ever emitted.
 */
export function generatePhaseScript(
  phase: ScriptPhase,
  actions: PackageAction[],
): string {
  const banner = renderCommentBlock(phaseTitle(phase), [
    "Generated by PSADT Studio for PSAppDeployToolkit v4.1.x.",
  ]);
  return [banner, "", suggestPhaseScript(phase, actions), ""].join("\n");
}

export function generateDetectionIntuneScript(
  rules: DetectionRule[],
): string {
  const enabled = rules.filter((r) => r.enabled);
  const checks: string[] = [
    "# Generated by PSADT - A Deploy Center",
    "# Intune Win32 detection script",
    "$detected = $true",
    "",
  ];

  for (const rule of enabled) {
    switch (rule.type) {
      case "msiProductCode":
        checks.push(
          `$MsiKeyPaths = @(`,
          `    "HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\${rule.productCode}",`,
          `    "HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\${rule.productCode}"`,
          `)`,
          `$MsiFound = $false`,
          `foreach ($MsiKey in $MsiKeyPaths) {`,
          `    if (Test-Path -LiteralPath $MsiKey) {`,
          `        $MsiFound = $true`,
          `        break`,
          `    }`,
          `}`,
          `if (-not $MsiFound) { $detected = $false }`,
        );
        break;
      case "fileExists":
        checks.push(
          `if (-not (Test-Path -LiteralPath ${psQuote(rule.path)})) { $detected = $false }`,
        );
        break;
      case "fileVersion": {
        const op =
          rule.operator === "equal"
            ? "-eq"
            : "-ge";
        checks.push(
          `$fv = (Get-Item -LiteralPath ${psQuote(rule.path)} -ErrorAction SilentlyContinue).VersionInfo.FileVersion`,
          `if (-not $fv -or ([version]$fv ${op} [version]${psQuote(rule.version)})) { $detected = $false }`,
        );
        break;
      }
      case "registryKeyExists":
        checks.push(
          `if (-not (Test-Path -LiteralPath ${psQuote(rule.key)})) { $detected = $false }`,
        );
        break;
      case "registryValueEquals":
        checks.push(
          `$reg = Get-ItemProperty -LiteralPath ${psQuote(rule.key)} -Name ${psQuote(rule.name)} -ErrorAction SilentlyContinue`,
          `if (-not $reg -or "$($reg.${rule.name})" -ne ${psQuote(rule.expectedValue)}) { $detected = $false }`,
        );
        break;
      case "customScript":
        checks.push(rule.script);
        break;
      default:
        break;
    }
  }

  checks.push("", "if ($detected) { Write-Output \"Detected\"; exit 0 } else { exit 1 }");
  return checks.join("\n");
}

function sanitizeScriptText(value: string): string {
  return value.replace(/'/g, "''");
}

export function generateIntuneDetectionScriptForPackage(
  pkg: PsadtStudioPackage,
  companyName: string,
): string {
  const appName = pkg.metadata.applicationName.trim() || "Application";
  const version = pkg.metadata.version.trim() || "0.0.0";
  const productCode = pkg.msiMetadata?.productCode?.trim() ?? "";
  const trackingKey = registryDetectionKey(
    pkg.registryTracking.companyName.trim() || companyName.trim() || "Ramklo",
    pkg.registryTracking.applicationName.trim() || appName,
  );

  if (pkg.packageMode === "msi" && productCode) {
    return [
      "# Generated by PSADT - A Deploy Center",
      "# Intune custom detection script (MSI + registry tracking fallback)",
      `$ProductCode = '${sanitizeScriptText(productCode)}'`,
      `$MinimumVersion = '${sanitizeScriptText(version)}'`,
      `$TrackingKey = '${sanitizeScriptText(trackingKey)}'`,
      "",
      "$UninstallKeys = @(",
      '    "HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\$ProductCode",',
      '    "HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\$ProductCode"',
      ")",
      "",
      "$Found = $false",
      "",
      "foreach ($Key in $UninstallKeys) {",
      "    if (Test-Path -LiteralPath $Key) {",
      "        $App = Get-ItemProperty -LiteralPath $Key -ErrorAction SilentlyContinue",
      "        if ($App.DisplayVersion) {",
      "            try {",
      "                if ([version]$App.DisplayVersion -ge [version]$MinimumVersion) {",
      "                    $Found = $true",
      "                }",
      "            } catch {",
      "                $Found = $true",
      "            }",
      "        } else {",
      "            $Found = $true",
      "        }",
      "    }",
      "}",
      "",
      "if (-not $Found -and (Test-Path -LiteralPath $TrackingKey)) {",
      "    $Track = Get-ItemProperty -LiteralPath $TrackingKey -ErrorAction SilentlyContinue",
      "    if ($Track.InstallStatus -eq 'Installed' -and $Track.Version) {",
      "        try {",
      "            if ([version]$Track.Version -ge [version]$MinimumVersion) {",
      "                $Found = $true",
      "            }",
      "        } catch {",
      "            $Found = $true",
      "        }",
      "    }",
      "}",
      "",
      "if ($Found) {",
      '    Write-Output "Detected"',
      "    exit 0",
      "} else {",
      "    exit 1",
      "}",
    ].join("\n");
  }

  return generateDetectionIntuneScript(pkg.detectionRules);
}

export function generateFullPreview(
  installActions: PackageAction[],
  uninstallActions: PackageAction[],
): string {
  return [
    generatePhaseScript("install", installActions),
    "",
    "#" + "=".repeat(72),
    "",
    generatePhaseScript("uninstall", uninstallActions),
  ].join("\n");
}
