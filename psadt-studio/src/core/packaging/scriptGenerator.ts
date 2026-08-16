import type { PackagingAnalysis, PackagingInput } from "../../types/packagingAnalysis";
import { getProfileById } from "./knownComplexApps";
import { escapedPsQuote, programDataStagingExpr, sanitizeSegment } from "./pathHelpers";

export const PSADT_VERSION = "4.1.8";

interface ScriptVars {
  companyName: string;
  appName: string;
  installerFileName: string;
  installFolderExpr: string;
  serverAddress?: string;
  licenseFileName?: string;
  stagingExpr: string; // e.g. "CompanyName\\MonitorERP"
}

function resolveVars(input: PackagingInput): ScriptVars {
  const companyName = (input.companyName || "CompanyName").trim() || "CompanyName";
  const appName = input.appName || "App";
  return {
    companyName,
    appName,
    installerFileName: input.installerFileName || "Setup.exe",
    installFolderExpr:
      input.installFolderHint?.trim() || "$env:ProgramFiles\\" + sanitizeSegment(appName),
    serverAddress: input.serverAddress,
    licenseFileName: input.licenseFiles?.[0]?.fileName,
    stagingExpr: programDataStagingExpr(companyName, appName),
  };
}

/**
 * Generate a PSAppDeployToolkit v4.1.x style Invoke-AppDeployToolkit.ps1.
 * The script uses PSADT v4 cmdlets (Start-ADTProcess, Set-ADTRegistryKey) and
 * is structured into Pre-Install / Install / Post-Install / Uninstall with
 * deployment notes for Intune and SCCM.
 */
export function generateAdvancedInvokeScript(
  input: PackagingInput,
  analysis: PackagingAnalysis,
): string {
  const vars = resolveVars(input);
  const profile = analysis.matchedProfileId ? getProfileById(analysis.matchedProfileId) : null;

  const lines: string[] = [];
  const date = new Date().toISOString().slice(0, 10);

  lines.push("<#");
  lines.push(`.SYNOPSIS`);
  lines.push(`    PSAppDeployToolkit v${PSADT_VERSION} deployment for ${vars.appName}.`);
  lines.push(`.NOTES`);
  lines.push(`    Genererad av PSADT Studio (Avancerad paketering) ${date}.`);
  lines.push(
    `    Rekommenderad kontext: ${analysis.recommendedContext.toUpperCase()} | ` +
      `Scope: ${analysis.recommendedScope}`,
  );
  if (profile) {
    lines.push(`    Profil: ${profile.displayName} (${profile.vendor}).`);
  }
  lines.push("#>");
  lines.push("");
  lines.push("[CmdletBinding()]");
  lines.push("param(");
  lines.push("    [ValidateSet('Install', 'Uninstall', 'Repair')]");
  lines.push("    [string]$DeploymentType = 'Install',");
  lines.push("    [ValidateSet('Interactive', 'Silent', 'NonInteractive')]");
  lines.push("    [string]$DeployMode = 'Interactive'");
  lines.push(")");
  lines.push("");
  lines.push("##================================================");
  lines.push("## MARK: Variables");
  lines.push("##================================================");
  lines.push(`$adtSession = @{`);
  lines.push(`    AppVendor  = '${escapeSingle(input.vendor ?? profile?.vendor ?? "")}'`);
  lines.push(`    AppName    = '${escapeSingle(vars.appName)}'`);
  lines.push(`    AppVersion = '${escapeSingle(input.version ?? "")}'`);
  lines.push(`    AppArch    = 'x64'`);
  lines.push(`    AppScriptDate = '${date}'`);
  lines.push(`    AppScriptAuthor = 'PSADT Studio'`);
  lines.push("}");
  lines.push("");
  lines.push("# --- Paket-specifika variabler ---");
  lines.push(`$Installer = "$PSScriptRoot\\Files\\${vars.installerFileName}"`);
  lines.push(`$InstallationFolder = "${vars.installFolderExpr}"`);
  if (analysis.recommendedStagingPath) {
    lines.push(`$StagePath = Join-Path $env:ProgramData "${vars.stagingExpr}"`);
  }
  if (vars.serverAddress) {
    lines.push(`$ServerAddress = "${escapeSingle(vars.serverAddress)}"`);
  }
  if (vars.licenseFileName && analysis.recommendedStagingPath) {
    lines.push(`$LicensePath = Join-Path $StagePath "${vars.licenseFileName}"`);
  } else if (vars.licenseFileName) {
    lines.push(`$LicensePath = "$PSScriptRoot\\Files\\${vars.licenseFileName}"`);
  }
  lines.push("");

  // ---- Pre-Install ----
  lines.push("##================================================");
  lines.push("## MARK: Pre-Install");
  lines.push("##================================================");
  if (analysis.preInstallSteps.length === 0) {
    lines.push("# Inga pre-install-steg krävs.");
  } else {
    if (analysis.recommendedStagingPath) {
      lines.push("if (-not (Test-Path -LiteralPath $StagePath)) {");
      lines.push("    New-Item -Path $StagePath -ItemType Directory -Force | Out-Null");
      lines.push("}");
      lines.push("");
      for (const lf of input.licenseFiles ?? []) {
        lines.push(
          `Copy-Item -Path "$PSScriptRoot\\Files\\${lf.fileName}" -Destination (Join-Path $StagePath "${lf.fileName}") -Force`,
        );
      }
      for (const cf of input.additionalFiles ?? []) {
        lines.push(
          `Copy-Item -Path "$PSScriptRoot\\Files\\${cf.fileName}" -Destination (Join-Path $StagePath "${cf.fileName}") -Force`,
        );
      }
      lines.push("");
    }
    if (analysis.requiresSystemProfileDesktop) {
      lines.push("# SYSTEM-installation kräver att systemprofile\\Desktop finns.");
      lines.push('$SystemProfileDesktop = "C:\\Windows\\System32\\config\\systemprofile\\Desktop"');
      lines.push("if (-not (Test-Path -LiteralPath $SystemProfileDesktop)) {");
      lines.push("    New-Item -Path $SystemProfileDesktop -ItemType Directory -Force | Out-Null");
      lines.push("}");
      lines.push("");
    }
  }

  // ---- Install ----
  lines.push("##================================================");
  lines.push("## MARK: Install");
  lines.push("##================================================");
  lines.push(buildInstallBlock(input, analysis, vars, profile?.id));
  lines.push("");

  // ---- Post-Install ----
  lines.push("##================================================");
  lines.push("## MARK: Post-Install");
  lines.push("##================================================");
  lines.push(
    `Set-ADTRegistryKey -Key "HKLM:\\SOFTWARE\\${vars.companyName}\\InstalledApps\\${vars.appName}" -Name "InstallStatus" -Value "Installed" -Type String`,
  );
  lines.push(
    `Set-ADTRegistryKey -Key "HKLM:\\SOFTWARE\\${vars.companyName}\\InstalledApps\\${vars.appName}" -Name "Version" -Value "${escapeSingle(input.version ?? "")}" -Type String`,
  );
  lines.push("");

  // ---- Uninstall ----
  lines.push("##================================================");
  lines.push("## MARK: Uninstall");
  lines.push("##================================================");
  if (analysis.uninstallCommand) {
    lines.push(buildUninstallBlock(analysis, vars));
  } else {
    lines.push("# Avinstallationssträng är inte bekräftad ännu.");
    lines.push("# Verifiera i testinstallation och uppdatera detta block.");
    lines.push(
      `Remove-ADTRegistryKey -Key "HKLM:\\SOFTWARE\\${vars.companyName}\\InstalledApps\\${vars.appName}"`,
    );
  }
  lines.push("");

  // ---- Notes ----
  lines.push("<#");
  lines.push("## Detection notes");
  for (const r of analysis.detectionRules) {
    const verify = r.mustVerifyAfterTest ? " [VERIFIERA EFTER TEST]" : "";
    lines.push(`  - ${r.summary}: ${r.value}${verify}`);
  }
  if (analysis.intuneInstructions) {
    lines.push("");
    lines.push("## Intune notes");
    lines.push(`  - App type: ${analysis.intuneInstructions.appType}`);
    lines.push(`  - Install behavior: ${analysis.intuneInstructions.installBehavior}`);
    lines.push(`  - Install: ${analysis.intuneInstructions.installCommand}`);
    lines.push(`  - Uninstall: ${analysis.intuneInstructions.uninstallCommand}`);
  }
  if (analysis.sccmInstructions) {
    lines.push("");
    lines.push("## SCCM notes");
    lines.push(`  - Deployment type: ${analysis.sccmInstructions.deploymentType}`);
    lines.push(`  - Behavior: ${analysis.sccmInstructions.installationBehavior}`);
    lines.push(`  - Collection: ${analysis.sccmInstructions.recommendedCollection}`);
  }
  lines.push("#>");
  lines.push("");

  return lines.join("\n");
}

function buildInstallBlock(
  input: PackagingInput,
  analysis: PackagingAnalysis,
  vars: ScriptVars,
  profileId?: string,
): string {
  const out: string[] = [];

  if (input.installerType === "msi") {
    out.push(`Start-ADTMsiProcess -Action Install -FilePath $Installer -ArgumentList '/qn /norestart'`);
    return out.join("\n");
  }

  if (profileId === "monitor-erp") {
    out.push("# Monitor ERP: korrekt quoting är kritisk — fel quoting kan göra att");
    out.push("# endast en Logs-mapp skapas i installationsmappen utan att klienten installeras.");
    out.push("$Arguments = @(");
    out.push('    "-q"');
    out.push(`    "INSTALLATION_FOLDER=${escapedPsQuote("$InstallationFolder")}"`);
    if (vars.licenseFileName) {
      out.push(`    "LICENSE_PATH=${escapedPsQuote("$LicensePath")}"`);
    }
    if (vars.serverAddress) {
      out.push(`    "SERVER_ADDRESS=${escapedPsQuote("$ServerAddress")}"`);
    }
    out.push(') -join " "');
    out.push("");
    out.push("Start-ADTProcess -FilePath $Installer -ArgumentList $Arguments -WindowStyle Hidden");
    return out.join("\n");
  }

  // Generic EXE
  const sw = analysis.silentSource.silentSwitch || "<VERIFIERA-SWITCH>";
  if (analysis.silentSource.isGuess) {
    out.push("# OBS: Tyst switch är inte bekräftad. Verifiera mot tillverkarens dokumentation");
    out.push("# eller kör i Windows Sandbox innan utrullning.");
  }
  out.push(`$Arguments = "${escapeSingle(sw)}"`);
  out.push("Start-ADTProcess -FilePath $Installer -ArgumentList $Arguments -WindowStyle Hidden");
  return out.join("\n");
}

function buildUninstallBlock(analysis: PackagingAnalysis, vars: ScriptVars): string {
  const out: string[] = [];
  const cmd = analysis.uninstallCommand ?? "";
  // Monitor ERP style: "Monitor Client Setup.exe" /uninstall /quiet
  const match = cmd.match(/^"([^"]+)"\s*(.*)$/);
  if (match) {
    const args = match[2].trim();
    out.push(`$UninstallArgs = "${escapeSingle(args)}"`);
    out.push("Start-ADTProcess -FilePath $Installer -ArgumentList $UninstallArgs -WindowStyle Hidden");
  } else {
    out.push(`Start-ADTProcess -FilePath $Installer -ArgumentList "${escapeSingle(cmd)}" -WindowStyle Hidden`);
  }
  out.push(
    `Remove-ADTRegistryKey -Key "HKLM:\\SOFTWARE\\${vars.companyName}\\InstalledApps\\${vars.appName}"`,
  );
  return out.join("\n");
}

function escapeSingle(value: string): string {
  return value.replace(/'/g, "''");
}
