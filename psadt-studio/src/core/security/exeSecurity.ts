/**
 * Signature/ASR risk model for executables — both PSADT Studio's own binaries
 * and files inside exported packages.
 *
 * Honesty principle: a signed file is NOT guaranteed to pass an ASR prevalence
 * rule. Risk is reported as Low/Medium/High with an explanation, never as a
 * guarantee.
 */

export type AsrRiskLevel = "low" | "medium" | "high" | "unknown";

export interface ExecutableSignatureInfo {
  exists: boolean;
  filePath: string;
  fileName: string;
  fileType: string;
  /** Whether the file carries a valid Authenticode signature. */
  signed: boolean;
  /** Raw Get-AuthenticodeSignature status (Valid, NotSigned, HashMismatch, ...). */
  signatureStatus: string;
  publisher: string;
  sha256: string;
  error?: string;
}

export interface ExecutableSecurityAssessment {
  info: ExecutableSignatureInfo;
  createdByStudio: boolean;
  asrRisk: AsrRiskLevel;
  reason: string;
}

const STUDIO_HINTS = ["psadt studio", "psadt-studio", "packagewrapper", "psadtstudio"];

export function looksCreatedByStudio(filePath: string): boolean {
  const p = filePath.toLowerCase();
  return STUDIO_HINTS.some((h) => p.includes(h));
}

/**
 * Determine ASR risk. Conservative and honest:
 *  - Unsigned + created by PSADT Studio  -> High (new unknown exe)
 *  - Unsigned (any origin)               -> High
 *  - Signed but newly built/low prevalence (created by Studio) -> Medium
 *  - Signed vendor/official binary       -> Low
 */
export function assessExecutable(
  info: ExecutableSignatureInfo,
  createdByStudioOverride?: boolean,
): ExecutableSecurityAssessment {
  const createdByStudio =
    createdByStudioOverride ?? looksCreatedByStudio(info.filePath);

  if (!info.exists) {
    return {
      info,
      createdByStudio,
      asrRisk: "unknown",
      reason: "Filen kunde inte hittas eller analyseras.",
    };
  }

  if (!info.signed) {
    return {
      info,
      createdByStudio,
      asrRisk: "high",
      reason: createdByStudio
        ? "Ny osignerad körbar fil skapad av PSADT Studio. Kan blockeras av ASR-regeln som blockerar filer utan prevalence, age eller trusted list criterion. Signera filen i releaseflödet."
        : "Osignerad körbar fil. Okända/osignerade exe kan blockeras av Microsoft Defender ASR.",
    };
  }

  if (createdByStudio) {
    return {
      info,
      createdByStudio,
      asrRisk: "medium",
      reason:
        "Filen är signerad men kan vara nybyggd med låg prevalence. Signering identifierar rätt publisher men garanterar inte att en helt ny build omedelbart passerar en ASR-prevalence-regel.",
    };
  }

  return {
    info,
    createdByStudio,
    asrRisk: "low",
    reason:
      "Signerad fil från extern/leverantörskälla. Lägre risk, men ASR-beslut beror på Defender-konfigurationen i miljön.",
  };
}

export function asrRiskLabel(level: AsrRiskLevel): string {
  switch (level) {
    case "low":
      return "Låg";
    case "medium":
      return "Medel";
    case "high":
      return "Hög";
    default:
      return "Okänd";
  }
}
