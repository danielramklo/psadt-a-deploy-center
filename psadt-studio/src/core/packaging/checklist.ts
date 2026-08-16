import type {
  PackagingAnalysis,
  PackagingChecklistItem,
  PackagingInput,
} from "../../types/packagingAnalysis";

export interface ChecklistState {
  /** User-confirmed manual items (verified in Sandbox etc.). */
  sandboxTested?: boolean;
  logsChecked?: boolean;
  uninstallVerified?: boolean;
}

export function buildComplexChecklist(
  input: PackagingInput,
  analysis: PackagingAnalysis,
  state: ChecklistState = {},
): PackagingChecklistItem[] {
  const items: PackagingChecklistItem[] = [];

  const silentOk = !analysis.silentSource.isGuess;
  items.push({
    id: "silent",
    label: "Silent install verifierad?",
    status: silentOk ? (analysis.silentSource.confidence === "vendor-confirmed" ? "ok" : "warn") : "todo",
    detail: analysis.silentSource.statusLabel,
  });

  items.push({
    id: "uninstall",
    label: "Uninstall verifierad?",
    status: state.uninstallVerified ? "ok" : analysis.uninstallCommand ? "warn" : "todo",
    detail: analysis.uninstallCommand
      ? `Kommando: ${analysis.uninstallCommand}`
      : "Ingen avinstallationssträng känd ännu.",
  });

  items.push({
    id: "context",
    label: "Installationskontext vald?",
    status: input.installContext === "auto" ? "warn" : "ok",
    detail: `Rekommenderad: ${analysis.recommendedContext.toUpperCase()} (${analysis.contextConfidence}).`,
  });

  items.push({
    id: "scope",
    label: "Per-user/per-machine analyserad?",
    status: "ok",
    detail: `Rekommenderad: ${analysis.recommendedScope === "machine" ? "Per-machine" : "Per-user"}.`,
  });

  items.push({
    id: "license",
    label: "Licens/config inkluderad?",
    status: analysis.requiresLicenseFile
      ? (input.licenseFiles?.length ?? 0) > 0
        ? "ok"
        : "todo"
      : "ok",
    detail: analysis.requiresLicenseFile
      ? (input.licenseFiles?.length ?? 0) > 0
        ? "Licensfil tillagd."
        : "Licensfil krävs men saknas."
      : "Ingen licensfil krävs.",
  });

  items.push({
    id: "unc",
    label: "UNC-risk kontrollerad?",
    status: analysis.requiresNetworkAccess
      ? analysis.recommendedStagingPath
        ? "ok"
        : "warn"
      : "ok",
    detail: analysis.requiresNetworkAccess
      ? analysis.recommendedStagingPath
        ? `Filer stagas lokalt till ${analysis.recommendedStagingPath}.`
        : "UNC används – överväg lokal staging."
      : "Ingen UNC-risk upptäckt.",
  });

  items.push({
    id: "registry",
    label: "Registry behövs?",
    status: "ok",
    detail: analysis.requiresRegistry
      ? "Registernyckel skrivs för detection/inventering."
      : "Ingen registry krävs.",
  });

  items.push({
    id: "precopy",
    label: "Filer behöver kopieras före installation?",
    status: analysis.requiresPreCopy ? (analysis.preInstallSteps.length > 0 ? "ok" : "warn") : "ok",
    detail: analysis.requiresPreCopy
      ? `${analysis.preInstallSteps.filter((s) => s.kind === "copy").length} fil(er) kopieras i Pre-Install.`
      : "Ingen pre-copy krävs.",
  });

  items.push({
    id: "detection",
    label: "Detection rule vald?",
    status: analysis.detectionRules.some((r) => r.mustVerifyAfterTest) ? "warn" : "ok",
    detail: analysis.detectionRules.some((r) => r.mustVerifyAfterTest)
      ? "Detection måste verifieras efter testinstallation."
      : "Detection bekräftad.",
  });

  items.push({
    id: "intune",
    label: "Intune-instruktion skapad?",
    status: analysis.intuneInstructions ? "ok" : "todo",
    detail: analysis.intuneInstructions ? "Win32 app-instruktion genererad." : "Ej vald.",
  });

  items.push({
    id: "sccm",
    label: "SCCM-instruktion skapad?",
    status: analysis.sccmInstructions ? "ok" : "todo",
    detail: analysis.sccmInstructions ? "Application-instruktion genererad." : "Ej vald.",
  });

  items.push({
    id: "sandbox",
    label: "Test i Windows Sandbox markerat?",
    status: state.sandboxTested ? "ok" : "todo",
    detail: state.sandboxTested ? "Markerat som testat." : "Kör paketet i Sandbox och bekräfta.",
  });

  items.push({
    id: "logs",
    label: "Loggar kontrollerade?",
    status: state.logsChecked ? "ok" : "todo",
    detail: state.logsChecked ? "Markerat som kontrollerat." : "Kontrollera installations-/PSADT-loggar.",
  });

  items.push({
    id: "exit",
    label: "Exit code hanterad?",
    status: analysis.exitCodes.length > 0 ? "ok" : "todo",
    detail: `${analysis.exitCodes.length} exit codes konfigurerade (0, 3010, 1641, 1603, 1618).`,
  });

  return items;
}
