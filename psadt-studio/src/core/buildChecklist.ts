import type { PsadtStudioPackage } from "../types/package";
import type { AppSettings } from "../types/package";
import { isSilentSwitchUnverified } from "./silentSwitch/verificationEngine";
import { suggestPhaseScript } from "./codeGenerator";
import { validateGeneratedScript } from "./validation/psadtValidation";
import {
  hasInvalidSourceInstaller,
  INVALID_SOURCE_INSTALLER_MESSAGE,
} from "./sourceInstallerValidation";
import type { DeploymentPhase } from "../types/deploymentOverrides";
import type { PackageAction } from "../types/actions";

function resolvedPhaseScript(
  pkg: PsadtStudioPackage,
  phase: DeploymentPhase,
  actions: PackageAction[],
): string {
  const override = pkg.deploymentOverrides?.[phase];
  if (override?.mode === "manual") return override.manualScript;
  return suggestPhaseScript(phase, actions);
}

function defenderExclusionItemDetail(count: number): string {
  return count
    ? `${count} förbjuden Defender/ASR-rad hittad – tas bort före export`
    : "Paketet lägger aldrig till Defender- eller ASR-undantag";
}

function fullGeneratedBody(pkg: PsadtStudioPackage): string {
  return [
    resolvedPhaseScript(pkg, "install", pkg.installActions),
    resolvedPhaseScript(pkg, "uninstall", pkg.uninstallActions),
    pkg.customization.enableRepair
      ? resolvedPhaseScript(pkg, "repair", pkg.repairActions)
      : "",
  ].join("\n");
}

export type ChecklistStatus = "ok" | "warn" | "error";

export interface ChecklistItem {
  id: string;
  label: string;
  status: ChecklistStatus;
  detail: string;
}

export function getBuildChecklist(
  pkg: PsadtStudioPackage | null,
  settings: AppSettings,
): ChecklistItem[] {
  if (!pkg) return [];

  const hasMsi = pkg.sourceFiles.some((f) => f.kind === "msi");
  const hasExe = pkg.sourceFiles.some((f) => f.kind === "exe");
  const hasGlobalBranding = [
    settings.psadtBranding.appIconPath,
    settings.psadtBranding.bannerClassicPath,
    settings.psadtBranding.companyLogoPath,
  ].some((p) => p?.trim());

  const validation = validateGeneratedScript(fullGeneratedBody(pkg), {
    expectSilent: pkg.metadata.installBehavior === "System",
  });
  const helpTextErrors = validation.findings.filter((f) =>
    f.rule.startsWith("helptext-"),
  );
  const defenderErrors = validation.findings.filter((f) =>
    f.rule.startsWith("defender-"),
  );
  const paramErrors = validation.errors.filter(
    (f) => !f.rule.startsWith("helptext-") && !f.rule.startsWith("defender-"),
  );
  const hasDescription =
    Boolean(pkg.metadata.description.trim()) || Boolean(pkg.descriptionMeta);

  return [
    {
      id: "source-installer",
      label: "Valid source installer",
      status: hasInvalidSourceInstaller(pkg)
        ? "error"
        : hasMsi || hasExe
          ? "ok"
          : "error",
      detail: hasInvalidSourceInstaller(pkg)
        ? INVALID_SOURCE_INSTALLER_MESSAGE
        : hasMsi
          ? pkg.msiMetadata?.fileName ?? "MSI present"
          : hasExe
            ? "EXE imported"
            : "Import an MSI or EXE for the application",
    },
    {
      id: "msi",
      label: "MSI / app file imported",
      status: hasMsi || hasExe ? "ok" : "error",
      detail: hasMsi
        ? pkg.msiMetadata?.fileName ?? "MSI present"
        : hasExe
          ? "EXE imported"
          : "Import an MSI or EXE",
    },
    {
      id: "appinfo",
      label: "Appinformation finns",
      status:
        pkg.metadata.applicationName.trim() && pkg.metadata.version.trim()
          ? "ok"
          : "error",
      detail: pkg.metadata.applicationName || "Appnamn saknas",
    },
    {
      id: "install",
      label: "Install command skapad",
      status: pkg.installActions.some((a) => a.enabled) ? "ok" : "error",
      detail: `${pkg.installActions.filter((a) => a.enabled).length} steg`,
    },
    ...(pkg.packageMode === "exe" || pkg.sourceFiles.some((f) => f.kind === "exe")
      ? [
          {
            id: "silentSwitch",
            label: "Silent switch verifierad",
            status: isSilentSwitchUnverified(pkg.silentSwitchVerification)
              ? "warn"
              : "ok",
            detail: pkg.silentSwitchVerification
              ? `${pkg.silentSwitchVerification.suggestedSwitch || "—"} (${pkg.silentSwitchVerification.confidenceLabel})`
              : "Kör verifiering under Installation",
          } as ChecklistItem,
        ]
      : []),
    {
      id: "uninstall",
      label: "Uninstall command skapad",
      status: pkg.uninstallActions.some((a) => a.enabled)
        ? "ok"
        : pkg.packageMode === "msi"
          ? "warn"
          : "ok",
      detail: pkg.uninstallActions.some((a) => a.enabled)
        ? "Uninstall via ProductCode / MSI"
        : "Lägg till avinstallation för MSI",
    },
    {
      id: "psparams",
      label: "PSADT v4.1.x-parameterkontroll",
      status: paramErrors.length ? "error" : "ok",
      detail: paramErrors.length
        ? paramErrors[0].message
        : "Inga ogiltiga parameterkombinationer",
    },
    {
      id: "helptext",
      label: "Ingen okommenterad hjälptext i scriptet",
      status: helpTextErrors.length ? "error" : "ok",
      detail: helpTextErrors.length
        ? `${helpTextErrors.length} rad(er) med okommenterad stödtext`
        : "Endast giltig kod / kommentarer",
    },
    {
      id: "repair",
      label: "Reparation definierad eller medvetet avstängd",
      status: "ok",
      detail: pkg.customization.enableRepair
        ? pkg.deploymentOverrides?.repair.mode === "manual"
          ? "Manuellt reparationskommando"
          : "Automatiskt reparationskommando"
        : "Reparation avstängd",
    },
    {
      id: "context",
      label: "Installationskontext vald",
      status: "ok",
      detail:
        pkg.metadata.installBehavior === "User"
          ? "User-kontext"
          : "System / Device-kontext",
    },
    {
      id: "noDefenderExclusions",
      label: "Inga automatiska Defender/ASR-undantag",
      status: defenderErrors.length ? "error" : "ok",
      detail: defenderExclusionItemDetail(defenderErrors.length),
    },
    {
      id: "noWrapperExe",
      label: "Exporten skapar ingen ny wrapper-.exe",
      status: "ok",
      detail:
        "Standardexport behåller officiella PSADT-binärer (Invoke-AppDeployToolkit.exe) signerade",
    },
    {
      id: "description",
      label: "Produktbeskrivning",
      status: hasDescription ? "ok" : "warn",
      detail: pkg.descriptionMeta
        ? `Källa: ${pkg.descriptionMeta.verificationStatus}`
        : hasDescription
          ? "Manuellt angiven"
          : "Hämta eller skriv en beskrivning",
    },
    {
      id: "detection",
      label: "Detection rule skapad",
      status: pkg.detectionRules.some((r) => r.enabled) ? "ok" : "warn",
      detail: pkg.detectionRules.find((r) => r.enabled)?.label ?? "Rekommenderas för Intune",
    },
    {
      id: "portal",
      label: "Portalikon (valfritt)",
      status: pkg.portalIcon.path?.trim() ? "ok" : "warn",
      detail: pkg.portalIcon.path
        ? pkg.portalIcon.fileName
        : "Valfritt — Intune/SCCM Software Center",
    },
    {
      id: "branding",
      label: "Global PSADT-branding",
      status: hasGlobalBranding ? "ok" : "warn",
      detail: hasGlobalBranding
        ? "Inställningar → PSADT Branding"
        : "Valfritt — dialoger använder standardmall",
    },
    {
      id: "output",
      label: "Output folder vald",
      status: pkg.metadata.outputFolder.trim() ? "ok" : "error",
      detail: pkg.metadata.outputFolder || "Välj var paketet ska skapas",
    },
    {
      id: "template",
      label: "PSADT v4 template",
      status: "ok",
      detail: "Laddas från %ProgramData%\\PSADT Studio\\Templates vid build",
    },
  ];
}

export function canBuildPackage(items: ChecklistItem[]): boolean {
  return !items.some((i) => i.status === "error");
}

export function getBuildBlockers(items: ChecklistItem[]): string[] {
  return items.filter((i) => i.status === "error").map((i) => i.label);
}
