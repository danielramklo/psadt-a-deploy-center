import type { PsadtStudioPackage } from "../types/package";
import { suggestionFromVerification } from "./exeSilentSwitches";
import type { SilentSwitchSuggestion } from "./exeSilentSwitches";
import { registryDetectionKey } from "../types/registryTracking";
import type { InstallerFramework } from "./silentSwitch/types";

export type InstallerType =
  | "MSI"
  | "EXE"
  | "Inno Setup"
  | "NSIS"
  | "InstallShield"
  | "WiX Burn"
  | "Squirrel"
  | "Advanced Installer"
  | "MSI wrapper"
  | "Unknown";

export interface InstallerAnalysisReport {
  installerType: InstallerType;
  publisher: string;
  version: string;
  productCode: string;
  upgradeCode: string;
  silentSwitch: SilentSwitchSuggestion | null;
  silentSwitchAnalysis?: {
    detected: string;
    suggested: string;
    verifiedVia: string;
    confidencePercent: number;
    level: string;
    notes: string;
  };
  detectionSummary: string;
  registryKey: string;
  uninstallMethod: string;
  restartBehavior: string;
  rebootRecommendation: string;
  possiblePrerequisites: string;
  installPreview: string;
  uninstallPreview: string;
  knownNotes: string;
  confidence: "High" | "Medium" | "Low";
}

function mapFrameworkToInstallerType(fw: string): InstallerType {
  const map: Record<string, InstallerType> = {
    "Inno Setup": "Inno Setup",
    NSIS: "NSIS",
    InstallShield: "InstallShield",
    "WiX Burn": "WiX Burn",
    Squirrel: "Squirrel",
    "Advanced Installer": "Advanced Installer",
    "MSI wrapper": "MSI wrapper",
    "ClickOnce": "EXE",
    "Custom bootstrapper": "EXE",
    Unknown: "Unknown",
  };
  return map[fw] ?? "EXE";
}

export function analyzePackage(
  pkg: PsadtStudioPackage,
  companyName: string,
): InstallerAnalysisReport {
  const msi = pkg.sourceFiles.find((f) => f.kind === "msi");
  const exe = pkg.sourceFiles.find((f) => f.kind === "exe");
  const company = pkg.registryTracking.companyName || companyName;
  const regKey = registryDetectionKey(company, pkg.metadata.applicationName);

  if (msi || pkg.packageMode === "msi") {
    const pc = pkg.msiMetadata?.productCode ?? msi?.productCode ?? "";
    const uc = pkg.msiMetadata?.upgradeCode ?? "";
    return {
      installerType: "MSI",
      publisher: pkg.metadata.publisher || pkg.msiMetadata?.manufacturer || "",
      version: pkg.metadata.version || pkg.msiMetadata?.productVersion || "",
      productCode: pc,
      upgradeCode: uc,
      silentSwitch: {
        switches: "/qn /norestart",
        framework: "Windows Installer",
        confidence: "High",
        notes: "Standard MSI silent parameters.",
      },
      detectionSummary: `Registry Tracking + Version (${regKey})`,
      registryKey: regKey,
      uninstallMethod: pc ? "msiexec /x <ProductCode> /qn" : "msiexec /x (ProductCode required)",
      restartBehavior: "Suppress (REBOOT=ReallySuppress)",
      rebootRecommendation: "Suppress (REBOOT=ReallySuppress)",
      possiblePrerequisites: "None detected for a standard MSI.",
      installPreview: [
        `$MsiFile = '${msi?.fileName ?? "app.msi"}'`,
        "$MsiPath = Join-Path -Path $adtSession.DirFiles -ChildPath $MsiFile",
        "if (-not (Test-Path -LiteralPath $MsiPath)) { throw \"MSI file not found: $MsiPath\" }",
        "if ([System.IO.Path]::GetExtension($MsiPath) -ne '.msi') { throw \"Invalid MSI file extension: $MsiPath\" }",
        "Start-ADTMsiProcess -Action 'Install' -FilePath $MsiPath",
      ].join("\n"),
      uninstallPreview: pc
        ? `Start-ADTMsiProcess -Action Uninstall -ProductCode '${pc}'`
        : "ProductCode missing",
      knownNotes: pc ? "MSI ProductCode detected." : "Enter ProductCode manually.",
      confidence: pc ? "High" : "Medium",
    };
  }

  const verification = pkg.silentSwitchVerification;
  const silent: SilentSwitchSuggestion | null = verification
    ? suggestionFromVerification(verification)
    : null;

  const framework = verification?.installerType ?? "Unknown";
  const switches = silent?.switches ?? "";
  const installArg = switches ? switches : "/* not verified */";
  const installerType = mapFrameworkToInstallerType(framework as InstallerFramework);

  return {
    installerType,
    publisher: pkg.metadata.publisher || "",
    version: pkg.metadata.version || "",
    productCode: pkg.msiMetadata?.productCode ?? "",
    upgradeCode: pkg.msiMetadata?.upgradeCode ?? "",
    silentSwitch: silent,
    silentSwitchAnalysis: verification
      ? {
          detected: verification.installerType,
          suggested: verification.suggestedSwitch || "—",
          verifiedVia: verification.webVerified
            ? verification.source
            : verification.cacheHit
              ? "Known installer cache"
              : "Local rules",
          confidencePercent: verification.confidencePercent,
          level: verification.verificationLevel,
          notes: verification.notes,
        }
      : undefined,
    detectionSummary: `Registry Tracking + Version (${regKey})`,
    registryKey: regKey,
    uninstallMethod: uninstallMethodForType(installerType),
    restartBehavior: "Suppress recommended for Intune/SCCM",
    rebootRecommendation: "Suppress recommended for Intune/SCCM",
    possiblePrerequisites: prerequisitesForType(installerType),
    installPreview: exe
      ? [
          `$ExeFile = '${exe.fileName}'`,
          "$ExePath = Join-Path -Path $adtSession.DirFiles -ChildPath $ExeFile",
          "if (-not (Test-Path -LiteralPath $ExePath)) { throw \"EXE file not found: $ExePath\" }",
          "if ([System.IO.Path]::GetExtension($ExePath) -ne '.exe') { throw \"Invalid EXE file extension: $ExePath\" }",
          `Start-ADTProcess -FilePath $ExePath -ArgumentList '${installArg}'`,
        ].join("\n")
      : "",
    uninstallPreview: "Add uninstall step manually for EXE installers.",
    knownNotes: verification?.notes ?? "EXE — run Silent Switch Verification.",
    confidence: silent?.confidence ?? "Low",
  };
}

function uninstallMethodForType(type: InstallerType): string {
  switch (type) {
    case "Inno Setup":
      return "unins000.exe /VERYSILENT (in install directory)";
    case "NSIS":
      return "uninstall.exe /S (in install directory)";
    case "InstallShield":
      return "setup.exe with ISS response file, or registry UninstallString";
    case "WiX Burn":
      return "Bundle .exe /uninstall /quiet";
    case "Advanced Installer":
      return "msiexec /x <ProductCode> /qn (MSI-based)";
    case "MSI":
    case "MSI wrapper":
      return "msiexec /x <ProductCode> /qn";
    default:
      return "Use registry UninstallString or vendor-documented switch.";
  }
}

function prerequisitesForType(type: InstallerType): string {
  switch (type) {
    case "Squirrel":
      return "Often per-user; may require .NET runtime.";
    case "WiX Burn":
      return "May chain prerequisites (e.g. VC++ redistributables, .NET).";
    case "InstallShield":
      return "May require Windows Installer + InstallShield prerequisites.";
    default:
      return "None detected. Verify vendor documentation.";
  }
}
