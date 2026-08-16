import type {
  InstallerType,
  SilentSourceAssessment,
  SourceConfidence,
} from "../../types/packagingAnalysis";
import { matchComplexAppProfile } from "./knownComplexApps";

const STATUS_LABELS: Record<SourceConfidence, string> = {
  "vendor-confirmed": "Bekräftad från tillverkarens dokumentation",
  "external-confirmed": "Bekräftad från extern källa",
  generic: "Generisk rekommendation – verifiera manuellt",
  uncertain: "Osäker switch – risk att installation inte gör något",
};

/** EXE silent switches we will never assume without a real source. */
const RISKY_EXE_GUESSES = ["/s", "/silent", "/verysilent", "/quiet", "-s", "-silent"];

/**
 * Known external silent-install knowledge bases, in priority order. The actual
 * web verification happens via the Tauri backend (verifySilentSwitchWeb); this
 * list documents the trust order used when labelling a result.
 */
export const SILENT_SOURCE_PRIORITY = [
  "Officiell dokumentation från tillverkaren",
  "SilentInstallHQ",
  "Advanced Installer (generell EXE/MSI-guide)",
  "ManageEngine software templates",
  "Intern generisk MSI/EXE-heuristik",
] as const;

export interface SilentSourceInput {
  appName: string;
  vendor?: string;
  installerType: InstallerType;
  installerFileName: string;
  proposedCommand?: string;
  documentationUrl?: string;
  /** Optional result of a backend web verification. */
  webConfirmed?: boolean;
  webSource?: string;
  webSourceUrl?: string;
  webSwitch?: string;
}

/**
 * Assess where a silent-install command comes from and how much we trust it.
 * For EXE we are deliberately conservative: we never silently accept a bare
 * /S, /quiet, /silent or /verysilent without a source.
 */
export function validateSilentInstallSource(
  input: SilentSourceInput,
): SilentSourceAssessment {
  const profile = matchComplexAppProfile({
    appName: input.appName,
    vendor: input.vendor,
    installerFileName: input.installerFileName,
  });

  if (profile) {
    return finalize({
      proposedCommand: input.proposedCommand ?? profile.silentSwitch,
      silentSwitch: profile.silentSwitch,
      confidence: "vendor-confirmed",
      source: profile.silentSwitchSource,
      sourceUrl: profile.silentSwitchSourceUrl,
      notes:
        "Tysta parametrar bekräftade från tillverkarens dokumentation. " +
        "Verifiera ändå i en testinstallation (Sandbox).",
      isGuess: false,
    });
  }

  if (input.installerType === "msi") {
    const cmd = input.proposedCommand?.trim() || "/qn /norestart";
    return finalize({
      proposedCommand: cmd,
      silentSwitch: cmd,
      confidence: input.webConfirmed ? "external-confirmed" : "generic",
      source: input.webConfirmed
        ? input.webSource ?? "Extern källa"
        : "Standard Windows Installer-syntax (/qn /norestart)",
      sourceUrl: input.webSourceUrl,
      notes:
        "MSI använder standardiserad tyst syntax. /qn kör utan UI, /norestart " +
        "förhindrar omstart. Detta är säkert för de allra flesta MSI-paket.",
      isGuess: false,
    });
  }

  if (input.webConfirmed && input.webSwitch) {
    return finalize({
      proposedCommand: input.webSwitch,
      silentSwitch: input.webSwitch,
      confidence: "external-confirmed",
      source: input.webSource ?? "Extern källa (SilentInstallHQ / Advanced Installer)",
      sourceUrl: input.webSourceUrl,
      notes:
        "Switch hittad i extern kunskapsbas. Bekräfta i testinstallation innan " +
        "produktionsutrullning.",
      isGuess: false,
    });
  }

  // EXE without a trustworthy source.
  const proposed = input.proposedCommand?.trim() ?? "";
  const looksLikeGuess =
    proposed === "" ||
    RISKY_EXE_GUESSES.includes(proposed.toLowerCase());

  if (looksLikeGuess) {
    return finalize({
      proposedCommand: proposed,
      silentSwitch: proposed,
      confidence: "uncertain",
      source: "Ingen bekräftad källa",
      notes:
        "Det går inte att säkert anta tyst switch för denna EXE. Olika " +
        "installer-ramverk (Inno, NSIS, InstallShield, WiX Burn) använder olika " +
        "switchar. Verifiera mot tillverkarens dokumentation eller kör i Sandbox " +
        "innan utrullning.",
      isGuess: true,
    });
  }

  return finalize({
    proposedCommand: proposed,
    silentSwitch: proposed,
    confidence: "generic",
    source: "Intern generisk EXE-heuristik",
    notes:
      "Switch baserad på heuristik/ramverksdetektering, inte på en bekräftad " +
      "källa. Verifiera manuellt.",
    isGuess: false,
  });
}

function finalize(
  partial: Omit<SilentSourceAssessment, "statusLabel">,
): SilentSourceAssessment {
  return { ...partial, statusLabel: STATUS_LABELS[partial.confidence] };
}

export function silentSourceBadgeClass(confidence: SourceConfidence): string {
  switch (confidence) {
    case "vendor-confirmed":
      return "source-badge vendor";
    case "external-confirmed":
      return "source-badge external";
    case "generic":
      return "source-badge generic";
    case "uncertain":
    default:
      return "source-badge uncertain";
  }
}
