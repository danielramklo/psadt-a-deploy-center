import type { PsadtStudioPackage } from "../types/package";
import { matchKnownPackage } from "./knowledgeBase";
import type { KnownPackage } from "./knowledgeBase";
import { registryDetectionKey } from "../types/registryTracking";

export interface DetectionRecommendation {
  method: string;
  intuneMethod: string;
  reasoning: string;
}

export interface ReturnCodeRecommendation {
  code: number;
  type: "Success" | "SoftReboot" | "HardReboot" | "Retry" | "Failed";
  meaning: string;
}

export interface AdvisorResult {
  installerType: string;
  installAction: string;
  installArguments: string;
  detection: DetectionRecommendation;
  registryTracking: "Enabled" | "Optional";
  rebootBehaviour: string;
  requirements: string[];
  prerequisites: string[];
  returnCodes: ReturnCodeRecommendation[];
  knownIssues: string[];
  confidence: number;
  source: string;
  knownPackage: KnownPackage | null;
  docUrl?: string;
}

/**
 * Decision tree for Intune detection, per the product vision.
 */
export function recommendDetection(pkg: PsadtStudioPackage): DetectionRecommendation {
  const hasProductCode = !!(pkg.msiMetadata?.productCode || pkg.sourceFiles.some((f) => f.productCode));
  const isMsi = pkg.packageMode === "msi" || pkg.sourceFiles.some((f) => f.kind === "msi");
  const exe = pkg.sourceFiles.find((f) => f.kind === "exe");
  const registryEnabled = pkg.registryTracking.enabled;
  const key = registryDetectionKey(pkg.registryTracking.companyName, pkg.metadata.applicationName);

  if (isMsi && hasProductCode) {
    return {
      method: "MSI ProductCode",
      intuneMethod: "MSI product code rule",
      reasoning:
        "This is an MSI with a ProductCode. ProductCode detection is the most reliable for MSI packages and updates correctly when the ProductCode changes between versions.",
    };
  }

  if (registryEnabled) {
    return {
      method: "Registry Tracking + Version",
      intuneMethod: `Registry value: ${key}\\Version equals ${pkg.metadata.version || "<version>"}`,
      reasoning:
        "DeployCenter manages this package and writes a tracking key with InstallStatus and Version. Registry Tracking + exact Version is the most predictable detection and prevents stale 'installed' results after an update.",
    };
  }

  if (exe) {
    return {
      method: "File Version",
      intuneMethod: "File version greater than or equal to installed version",
      reasoning:
        "This is an EXE installer with a versioned executable. File Version detection works well when registry tracking is disabled.",
    };
  }

  return {
    method: "Registry Version",
    intuneMethod: "Registry value version match",
    reasoning:
      "No ProductCode or registry tracking detected. Fall back to a registry version value written by the vendor's uninstall key.",
  };
}

const BASE_RETURN_CODES: ReturnCodeRecommendation[] = [
  { code: 0, type: "Success", meaning: "Success" },
  { code: 3010, type: "SoftReboot", meaning: "Success, soft reboot required" },
  { code: 1641, type: "HardReboot", meaning: "Success, hard reboot initiated" },
];

export function recommendReturnCodes(known: KnownPackage | null): ReturnCodeRecommendation[] {
  const codes = [...BASE_RETURN_CODES];
  if (known) {
    for (const rc of known.returnCodes) {
      if (!codes.some((c) => c.code === rc.code)) {
        codes.push({ code: rc.code, type: "Failed", meaning: rc.meaning });
      }
    }
  }
  return codes;
}

export function recommendRequirements(pkg: PsadtStudioPackage, known: KnownPackage | null): string[] {
  if (known && known.requirements.length) return known.requirements;
  const reqs: string[] = [];
  const arch = pkg.metadata.architecture;
  if (arch === "x64") reqs.push("x64 only");
  else if (arch === "x86") reqs.push("x86 (32-bit)");
  else reqs.push("x86 or x64");
  reqs.push("Windows 10 22H2 or later");
  reqs.push("Windows 11 23H2 supported");
  reqs.push("Minimum 200 MB free disk space");
  return reqs;
}

/**
 * Build the full advisor recommendation by combining installer analysis with the
 * community knowledge base.
 */
export function buildAdvisorResult(pkg: PsadtStudioPackage): AdvisorResult {
  const known = matchKnownPackage(pkg);
  const detection = recommendDetection(pkg);
  const isMsi = pkg.packageMode === "msi" || pkg.sourceFiles.some((f) => f.kind === "msi");

  if (known) {
    return {
      installerType: known.installerType,
      installAction: known.installAction,
      installArguments: known.installArguments,
      detection: {
        method: known.detection,
        intuneMethod: known.intuneDetection,
        reasoning: `Known package "${known.name}" — recommended detection from the community knowledge base.`,
      },
      registryTracking: known.registryTracking,
      rebootBehaviour: known.rebootBehaviour,
      requirements: known.requirements,
      prerequisites: known.prerequisites,
      returnCodes: recommendReturnCodes(known),
      knownIssues: known.knownIssues,
      confidence: known.confidence,
      source: `Community Knowledge Base${known.docUrl ? " + vendor documentation" : ""}`,
      knownPackage: known,
      docUrl: known.docUrl,
    };
  }

  const verification = pkg.silentSwitchVerification;
  const installArguments = isMsi
    ? "/qn /norestart"
    : verification?.suggestedSwitch || pkg.arguments.install.exeSilentArguments || "/S";

  return {
    installerType: isMsi ? "MSI" : verification?.installerType || "EXE",
    installAction: isMsi ? "Start-ADTMsiProcess" : "Start-ADTProcess",
    installArguments,
    detection,
    registryTracking: "Enabled",
    rebootBehaviour: "Suppress",
    requirements: recommendRequirements(pkg, null),
    prerequisites: [],
    returnCodes: recommendReturnCodes(null),
    knownIssues: [],
    confidence: verification ? verification.confidencePercent : 60,
    source: verification?.webVerified ? "Silent switch verification" : "Heuristic analysis",
    knownPackage: null,
  };
}

/**
 * Apply advisor recommendations to a package, returning a new package object.
 * Only fills detection/arguments/registry tracking — never overwrites the user's
 * installer files or version.
 */
export function applyAdvisorRecommendations(
  pkg: PsadtStudioPackage,
  advisor: AdvisorResult,
): PsadtStudioPackage {
  const isMsi = pkg.packageMode === "msi" || pkg.sourceFiles.some((f) => f.kind === "msi");
  const next: PsadtStudioPackage = {
    ...pkg,
    registryTracking: {
      ...pkg.registryTracking,
      enabled: advisor.registryTracking === "Enabled" ? true : pkg.registryTracking.enabled,
    },
    arguments: {
      ...pkg.arguments,
      install: {
        ...pkg.arguments.install,
        msiArguments: isMsi ? advisor.installArguments : pkg.arguments.install.msiArguments,
        exeSilentArguments: isMsi
          ? pkg.arguments.install.exeSilentArguments
          : advisor.installArguments,
        suppressReboot: advisor.rebootBehaviour === "Suppress" ? true : pkg.arguments.install.suppressReboot,
      },
    },
    metadata: {
      ...pkg.metadata,
      restartBehavior: advisor.rebootBehaviour === "Suppress" ? "None" : pkg.metadata.restartBehavior,
    },
    isDirty: true,
    updatedAt: new Date().toISOString(),
  };
  return next;
}
