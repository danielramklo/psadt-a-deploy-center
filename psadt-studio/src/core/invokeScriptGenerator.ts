import type { PackageAction } from "../types/actions";
import type { PackageCustomization } from "../types/customization";
import { suggestPhaseScript } from "./codeGenerator";
import { commentLine } from "./scriptComments";
import type { RegistryTrackingSettings } from "../types/registryTracking";
import { registryDetectionKey } from "../types/registryTracking";
import type { DeploymentOverrides, PhaseOverrideState } from "../types/deploymentOverrides";

import { PACKAGE_ENGINE, PSADT_VERSION } from "./deployConstants";

export { PSADT_VERSION };

export interface InvokeScriptSession {
  appVendor: string;
  appName: string;
  appVersion: string;
  appArch: string;
  appScriptAuthor: string;
  appScriptDate: string;
}

export interface InvokeScriptGenerationInput {
  templateContent: string;
  session: InvokeScriptSession;
  installActions: PackageAction[];
  uninstallActions: PackageAction[];
  repairActions: PackageAction[];
  registryTracking: RegistryTrackingSettings;
  customization: PackageCustomization;
  publisher: string;
  productCode: string;
  /** Optional per-phase manual overrides. When mode === "manual", the manual
   *  script replaces the auto-generated body for that phase. */
  deploymentOverrides?: DeploymentOverrides;
}

function psQuote(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function replaceMarker(
  content: string,
  marker: string,
  replacement: string,
): string {
  const line = `    ## <${marker}>`;
  if (!content.includes(line)) {
    return content;
  }
  const indent = "    ";
  const block = replacement
    .split("\n")
    .map((l) => (l.trim() ? `${indent}${l}` : l))
    .join("\n");
  return content.replace(line, `${line}\n${block}`);
}

function stripZeroConfigBlock(
  content: string,
  label:
    | "Handle Zero-Config MSI installations"
    | "Handle Zero-Config MSI uninstallations"
    | "Handle Zero-Config MSI repairs",
): string {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(
    `[ \\t]*## ${escaped}[\\s\\S]*?(?=\\r?\\n[ \\t]*## <Perform)`,
    "g",
  );
  return content.replace(re, "");
}

function stripTemplateInstallEndPrompt(content: string): string {
  return content.replace(
    /\r?\n[ \t]*## Display a message at the end of the install\.[\s\S]*?if \(\!\$adtSession\.UseDefaultMsi\)\s*\{[\s\S]*?\}\s*(?=\r?\n\})/,
    "",
  );
}

function patchAdtSession(
  content: string,
  session: InvokeScriptSession,
): string {
  let result = content;
  const replacements: [RegExp, string][] = [
    [/AppVendor = '.*?'/, `AppVendor = ${psQuote(session.appVendor)}`],
    [/AppName = '.*?'/, `AppName = ${psQuote(session.appName)}`],
    [/AppVersion = '.*?'/, `AppVersion = ${psQuote(session.appVersion)}`],
    [/AppArch = '.*?'/, `AppArch = ${psQuote(session.appArch)}`],
    [
      /AppScriptAuthor = '.*?'/,
      `AppScriptAuthor = ${psQuote(session.appScriptAuthor)}`,
    ],
    [
      /AppScriptDate = '.*?'/,
      `AppScriptDate = ${psQuote(session.appScriptDate)}`,
    ],
  ];
  for (const [pattern, value] of replacements) {
    result = result.replace(pattern, value);
  }
  return result;
}

/**
 * Resolve the body for a phase. If a manual override is active, the user's
 * script is used verbatim (already validated in the UI / at export). Otherwise
 * the automatic body is generated. Output is always valid PowerShell or
 * `#`-commented lines — never raw support text.
 */
function resolvePhaseBody(
  actions: PackageAction[],
  phase: "install" | "uninstall" | "repair",
  override?: PhaseOverrideState,
): string {
  if (override?.mode === "manual") {
    const manual = override.manualScript.trim();
    return manual.length ? manual : commentLine(`No ${phase} actions configured.`);
  }
  return suggestPhaseScript(phase, actions);
}

function generatePostInstallRegistry(
  tracking: RegistryTrackingSettings,
  meta: {
    displayName: string;
    version: string;
    publisher: string;
    productCode: string;
  },
): string {
  if (!tracking.enabled) return "";

  const key = registryDetectionKey(
    tracking.companyName,
    tracking.applicationName || meta.displayName,
  );

  // Static metadata known at build time.
  const staticValues: [string, string][] = [
    ["DisplayName", meta.displayName],
    ["Version", meta.version],
    ["Publisher", meta.publisher],
    ["ProductCode", meta.productCode],
    ["InstallStatus", "Installed"],
    ["PackageEngine", PACKAGE_ENGINE],
    ["PSADTVersion", PSADT_VERSION],
  ];

  return [
    "",
    "# --- PSADT - A Deploy Center: Post-install registry tracking ---",
    "Write-ADTLogEntry -Message 'Writing install tracking registry key.' -Severity 1",
    "$installDate = Get-Date -Format 'yyyy-MM-dd'",
    "$installTime = Get-Date -Format 'HH:mm:ss'",
    ...staticValues.map(
      ([name, value]) =>
        `Set-ADTRegistryKey -Key ${psQuote(key)} -Name ${psQuote(name)} -Value ${psQuote(value)} -Type String`,
    ),
    `Set-ADTRegistryKey -Key ${psQuote(key)} -Name 'InstallDate' -Value $installDate -Type String`,
    `Set-ADTRegistryKey -Key ${psQuote(key)} -Name 'InstallTime' -Value $installTime -Type String`,
    "",
  ].join("\n");
}

function generateKeepDesktopClean(
  customization: PackageCustomization,
  appName: string,
): string {
  if (!customization.keepDesktopClean) return "";
  const filter = (appName.trim() || "").replace(/['"]/g, "");
  if (!filter) return "";
  return [
    "",
    "# --- PSADT - A Deploy Center: Keep Desktop Clean ---",
    "# Removes desktop shortcuts created by the installer; Start Menu shortcuts are kept.",
    "Write-ADTLogEntry -Message 'Keep Desktop Clean: removing desktop shortcuts.' -Severity 1",
    "$adtCleanDesktops = @([Environment]::GetFolderPath('CommonDesktopDirectory'), [Environment]::GetFolderPath('Desktop'))",
    "foreach ($adtCleanDesktop in $adtCleanDesktops) {",
    `    Get-ChildItem -LiteralPath $adtCleanDesktop -Filter ${psQuote(`*${filter}*.lnk`)} -ErrorAction SilentlyContinue | ForEach-Object {`,
    '        Write-ADTLogEntry -Message \"Removing desktop shortcut: $($_.FullName)\" -Severity 1',
    "        Remove-ADTFile -Path $_.FullName",
    "    }",
    "}",
    "",
  ].join("\n");
}

function generatePostInstallPrompt(customization: PackageCustomization): string {
  if (!customization.showPostInstallMessage) return "";
  return [
    "",
    "# --- PSADT - A Deploy Center: Post-install user message ---",
    "Show-ADTInstallationPrompt",
    `-Message ${psQuote(customization.postInstallMessage)}`,
    `-ButtonRightText ${psQuote(customization.postInstallButtonText)}`,
    "-NoWait",
    "",
  ].join("\n");
}

function generatePostUninstallRegistry(
  tracking: RegistryTrackingSettings,
  meta: { displayName: string },
): string {
  if (!tracking.enabled) return "";

  const key = registryDetectionKey(
    tracking.companyName,
    tracking.applicationName || meta.displayName,
  );

  if (tracking.uninstallMode === "removeKey") {
    return [
      "",
      "# --- PSADT - A Deploy Center: Remove install tracking registry key ---",
      "Write-ADTLogEntry -Message 'Removing install tracking registry key.' -Severity 1",
      `Remove-ADTRegistryKey -Key ${psQuote(key)} -Recurse`,
      "",
    ].join("\n");
  }

  return [
    "",
    "# --- PSADT - A Deploy Center: Mark application as uninstalled ---",
    "Write-ADTLogEntry -Message 'Updating install tracking registry (Uninstalled).' -Severity 1",
    // Timestamp captured at RUNTIME.
    "$uninstallTimestamp = Get-Date -Format 'yyyy-MM-ddTHH:mm:ssK'",
    `Set-ADTRegistryKey -Key ${psQuote(key)} -Name 'InstallStatus' -Value 'Uninstalled' -Type String`,
    `Set-ADTRegistryKey -Key ${psQuote(key)} -Name 'UninstallTimestamp' -Value $uninstallTimestamp -Type String`,
    "",
  ].join("\n");
}

export function scriptContainsRegistryTracking(script: string): boolean {
  return (
    script.includes("Set-ADTRegistryKey") &&
    script.includes("InstallStatus") &&
    script.includes("InstalledApps")
  );
}

export function generateInvokeAppDeployToolkit(
  input: InvokeScriptGenerationInput,
): string {
  const overrides = input.deploymentOverrides;
  const installBody = resolvePhaseBody(
    input.installActions,
    "install",
    overrides?.install,
  );
  const uninstallBody = resolvePhaseBody(
    input.uninstallActions,
    "uninstall",
    overrides?.uninstall,
  );
  const repairBody = resolvePhaseBody(
    input.repairActions,
    "repair",
    overrides?.repair,
  );

  const postInstall = [
    generateKeepDesktopClean(input.customization, input.session.appName),
    generatePostInstallRegistry(input.registryTracking, {
      displayName: input.session.appName,
      version: input.session.appVersion,
      publisher: input.publisher,
      productCode: input.productCode,
    }),
    generatePostInstallPrompt(input.customization),
  ].join("\n");

  const postUninstall = generatePostUninstallRegistry(input.registryTracking, {
    displayName: input.session.appName,
  });

  let content = input.templateContent;
  content = patchAdtSession(content, input.session);
  content = stripZeroConfigBlock(content, "Handle Zero-Config MSI installations");
  content = stripZeroConfigBlock(content, "Handle Zero-Config MSI uninstallations");
  content = stripZeroConfigBlock(content, "Handle Zero-Config MSI repairs");
  content = stripTemplateInstallEndPrompt(content);

  content = replaceMarker(content, "Perform Installation tasks here", installBody);
  content = replaceMarker(
    content,
    "Perform Uninstallation tasks here",
    uninstallBody,
  );
  content = replaceMarker(
    content,
    "Perform Post-Installation tasks here",
    postInstall,
  );
  content = replaceMarker(
    content,
    "Perform Post-Uninstallation tasks here",
    postUninstall,
  );

  const repairEnabled =
    input.customization.enableRepair ||
    overrides?.repair.mode === "manual";
  const hasRepairBody = repairBody.trim() && !repairBody.trim().startsWith("# No repair");
  if (repairEnabled && hasRepairBody) {
    content = replaceMarker(content, "Perform Repair tasks here", repairBody);
  } else {
    content = replaceMarker(
      content,
      "Perform Repair tasks here",
      "Write-ADTLogEntry -Message 'Repair is not configured for this package.' -Severity 1",
    );
  }

  return content;
}

export function buildInvokeSession(
  pkg: {
    metadata: {
      applicationName: string;
      version: string;
      publisher: string;
      architecture: string;
    };
  },
  company: string,
): InvokeScriptSession {
  const arch =
    pkg.metadata.architecture === "x86"
      ? "x86"
      : pkg.metadata.architecture === "x64"
        ? "x64"
        : "";
  return {
    appVendor: pkg.metadata.publisher || company,
    appName: pkg.metadata.applicationName,
    appVersion: pkg.metadata.version,
    appArch: arch,
    appScriptAuthor: "PSADT Studio",
    appScriptDate: todayIsoDate(),
  };
}

export function patchConfigPsd1(
  content: string,
  companyName: string,
  applicationName: string,
): string {
  const company = companyName.trim() || "Ramklo";
  const app = applicationName.trim() || "Application";
  const logPath = `C:\\\\ProgramData\\\\${company}\\\\Logs\\\\${app}`;

  let result = content;
  result = result.replace(
    /CompanyName = '[^']*'/,
    `CompanyName = '${company.replace(/'/g, "''")}'`,
  );
  result = result.replace(/LogPath = '[^']*'/, `LogPath = '${logPath}'`);
  result = result.replace(
    /LogPathNoAdminRights = '[^']*'/,
    `LogPathNoAdminRights = '${logPath}'`,
  );
  if (result.includes("Logo = ")) {
    result = result.replace(/Logo = '[^']*'/, "Logo = '..\\Assets\\AppIcon.png'");
    result = result.replace(
      /LogoDark = '[^']*'/,
      "LogoDark = '..\\Assets\\AppIcon.png'",
    );
    result = result.replace(
      /Banner = '[^']*'/,
      "Banner = '..\\Assets\\Banner.Classic.png'",
    );
  }
  return result;
}

export async function loadDefaultInvokeTemplate(): Promise<string> {
  const { readTextFile, ensurePsadtTemplate } = await import(
    "../services/tauriClient"
  );
  const templateDir = await ensurePsadtTemplate();
  const sep = templateDir.includes("\\") ? "\\" : "/";
  return readTextFile(`${templateDir}${sep}Invoke-AppDeployToolkit.ps1`);
}
