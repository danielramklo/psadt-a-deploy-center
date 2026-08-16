import type { SilentSwitchVerificationResult } from "./silentSwitch/types";
import { verificationLevelToLegacy } from "./silentSwitch/verificationEngine";

/** @deprecated Use verifySilentSwitchForExe — kept for MSI / legacy callers */
export type SwitchConfidence = "High" | "Medium" | "Low";

export interface SilentSwitchSuggestion {
  switches: string;
  framework: string;
  confidence: SwitchConfidence;
  notes: string;
  verificationLevel?: string;
  source?: string;
  confidencePercent?: number;
}

export function suggestionFromVerification(
  v: SilentSwitchVerificationResult,
): SilentSwitchSuggestion {
  return {
    switches: v.suggestedSwitch,
    framework: v.installerType,
    confidence: verificationLevelToLegacy(v.verificationLevel),
    notes: v.notes,
    verificationLevel: v.verificationLevel,
    source: v.source,
    confidencePercent: v.confidencePercent,
  };
}

/** Legacy filename-only guess — returns Unverified empty switch when unknown */
export function suggestSilentSwitches(
  fileName: string,
  productName: string,
): SilentSwitchSuggestion {
  void productName;
  const lower = fileName.toLowerCase();
  if (lower.includes("innosetup") || lower.includes("inno")) {
    return {
      switches: "/VERYSILENT /SUPPRESSMSGBOXES /NORESTART",
      framework: "Inno Setup",
      confidence: "Medium",
      notes: "Filename hint only — run Silent Switch Verification.",
    };
  }
  if (lower.includes("nsis")) {
    return {
      switches: "/S",
      framework: "NSIS",
      confidence: "Medium",
      notes: "Filename hint only — run Silent Switch Verification.",
    };
  }
  return {
    switches: "",
    framework: "Unknown",
    confidence: "Low",
    notes: "Ej verifierad — kör Silent Switch Verification Engine.",
  };
}
