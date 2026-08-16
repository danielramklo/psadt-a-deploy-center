import type { InstallExeAction } from "../../types/actions";
import type { PsadtStudioPackage } from "../../types/package";
import { createAction, touchPackage } from "../packageFactory";
import {
  detectInstallerFramework,
  verifySilentSwitchWeb,
  type ExeMetadata,
} from "../../services/tauriClient";
import { lookupKnownInstaller } from "./knownInstallersCache";
import {
  filenameHeuristic,
  localRuleForFramework,
  mapDetectedType,
} from "./localRules";
import type {
  DetectionConfidence,
  InstallerFramework,
  SilentSwitchAlternative,
  SilentSwitchVerificationResult,
  VerificationLevel,
} from "./types";

export interface VerifySilentSwitchInput {
  filePath: string;
  fileName: string;
  productName: string;
  publisher: string;
  originalFileName: string;
  exeMetadata?: ExeMetadata | null;
  skipWeb?: boolean;
}

function levelFromParts(
  localConf: DetectionConfidence,
  webMatch: boolean,
  webPercent: number,
  cacheHit: boolean,
  hasSwitch: boolean,
): { level: VerificationLevel; percent: number; label: string } {
  if (!hasSwitch) {
    return {
      level: "Unverified",
      percent: 0,
      label: "Manual testing recommended",
    };
  }
  if (cacheHit || (webMatch && webPercent >= 85) || localConf === "High") {
    return { level: "Verified", percent: Math.max(webPercent, 92), label: "Verified" };
  }
  if (webMatch || localConf === "Medium") {
    return {
      level: "Likely",
      percent: Math.max(webPercent, 65),
      label: "Likely correct",
    };
  }
  return {
    level: "Unverified",
    percent: Math.min(webPercent, 35),
    label: "Manual testing recommended",
  };
}

function mergeFramework(
  detected: { installerType: string; confidence: string; signals: string[] },
  fileName: string,
): { framework: InstallerFramework; confidence: DetectionConfidence; signals: string[] } {
  const signals = [...detected.signals];
  let framework = mapDetectedType(detected.installerType);
  let confidence = (detected.confidence as DetectionConfidence) || "Low";

  const fileHint = filenameHeuristic(fileName);
  if (fileHint) {
    signals.push(fileHint.signal);
    if (confidence === "Low") {
      framework = fileHint.framework;
      confidence = fileHint.confidence;
    }
  }

  return { framework, confidence, signals };
}

export async function verifySilentSwitchForExe(
  input: VerifySilentSwitchInput,
): Promise<SilentSwitchVerificationResult> {
  const cache = lookupKnownInstaller(
    input.fileName,
    input.productName,
    input.originalFileName,
  );

  const detection = await detectInstallerFramework(input.filePath, input.fileName);
  const merged = mergeFramework(detection, input.fileName);

  let installerType = merged.framework;
  let suggestedSwitch = "";
  let source = "Local rules";
  let sourceUrl: string | undefined;
  let alternatives: SilentSwitchAlternative[] = [];
  let notes = "";
  let cacheHit = false;
  let localRuleMatch = false;
  let installerTypeConfidence = merged.confidence;

  if (cache) {
    cacheHit = true;
    installerType = cache.installerType;
    suggestedSwitch = cache.silentSwitch;
    source = `Known installer cache (${cache.source})`;
    sourceUrl = cache.sourceUrl;
    installerTypeConfidence = "High";
    notes = `Cache hit for ${cache.cacheKey}.`;
    localRuleMatch = true;
  } else {
    const local = localRuleForFramework(merged.framework);
    localRuleMatch = Boolean(local.switches);
    suggestedSwitch = local.switches;
    notes = local.notes;
    if (merged.framework === "Unknown" && !local.switches) {
      notes =
        "Silent switch kunde inte verifieras. Manuell testning rekommenderas.";
      installerTypeConfidence = "Low";
    }
  }

  if (input.exeMetadata?.fileDescription) {
    merged.signals.push(`FileDescription: ${input.exeMetadata.fileDescription}`);
  }

  let webVerified = false;
  let webPercent = 0;

  if (!input.skipWeb && suggestedSwitch) {
    try {
      const web = await verifySilentSwitchWeb(
        input.productName || input.fileName,
        input.originalFileName || input.fileName,
        suggestedSwitch,
      );
      webPercent = web.confidencePercent;
      if (web.matched) {
        webVerified = true;
        source = web.source;
        sourceUrl = web.sourceUrl || sourceUrl;
        notes = web.notes;
        alternatives = web.extractedSwitches
          .filter((s) => s !== suggestedSwitch)
          .map((s) => ({
            switches: s,
            source: web.source,
            sourceUrl: web.sourceUrl,
          }));
        if (!web.matchesLocal && web.extractedSwitches[0]) {
          alternatives.unshift({
            switches: suggestedSwitch,
            source: "Local rules",
          });
          suggestedSwitch = web.extractedSwitches[0];
        }
      } else if (!cacheHit) {
        notes = `${notes} ${web.notes}`.trim();
      }
    } catch {
      notes = `${notes} Web verification unavailable.`.trim();
    }
  }

  const { level, percent, label } = levelFromParts(
    installerTypeConfidence,
    webVerified,
    webPercent,
    cacheHit,
    Boolean(suggestedSwitch.trim()),
  );

  const confidencePercent = cacheHit
    ? 98
    : Math.max(percent, webPercent, installerTypeConfidence === "High" ? 80 : 0);

  return {
    installerType,
    installerTypeConfidence,
    detectionSignals: merged.signals,
    suggestedSwitch: suggestedSwitch.trim(),
    verificationLevel: level,
    confidencePercent,
    confidenceLabel: label,
    source,
    sourceUrl,
    alternatives,
    notes: notes || "No additional notes.",
    localRuleMatch,
    cacheHit,
    webVerified,
    localTestResult: null,
  };
}

export function verificationLevelToLegacy(
  level: VerificationLevel,
): "High" | "Medium" | "Low" {
  if (level === "Verified") return "High";
  if (level === "Likely") return "Medium";
  return "Low";
}

export function isSilentSwitchUnverified(
  result: SilentSwitchVerificationResult | undefined,
): boolean {
  if (!result) return true;
  return (
    result.verificationLevel === "Unverified" ||
    !result.suggestedSwitch.trim() ||
    result.confidencePercent < 50
  );
}

export function applySilentVerificationToPackage(
  pkg: PsadtStudioPackage,
  verification: SilentSwitchVerificationResult,
): PsadtStudioPackage {
  const exeFile = pkg.sourceFiles.find((f) => f.kind === "exe");
  if (!exeFile) {
    return touchPackage({ ...pkg, silentSwitchVerification: verification });
  }
  const sw = verification.suggestedSwitch.trim();
  const appName = pkg.metadata.applicationName || exeFile.fileName;
  let next = touchPackage({
    ...pkg,
    packageMode: "exe",
    silentSwitchVerification: verification,
    sourceFiles: pkg.sourceFiles.map((f) =>
      f.id === exeFile.id ? { ...f, silentSwitches: sw } : f,
    ),
  });
  if (!sw) return next;
  const installExe = createAction("installExe", `Install ${appName}`) as InstallExeAction;
  installExe.fileName = exeFile.fileName;
  installExe.silentArguments = sw;
  installExe.waitForChildProcesses = true;
  return touchPackage({
    ...next,
    installActions: [installExe],
  });
}
