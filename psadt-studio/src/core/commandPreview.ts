import type { PsadtStudioPackage } from "../types/package";
import type { DeploymentPhase } from "../types/deploymentOverrides";
import type { PackageAction } from "../types/actions";
import { suggestPhaseScript } from "./codeGenerator";
import {
  DEPLOYMENT_INSTALL_CMD,
  DEPLOYMENT_UNINSTALL_CMD,
  DEPLOYMENT_REPAIR_CMD,
} from "./deployConstants";
import { registryDetectionKey } from "../types/registryTracking";

function resolvedPhaseScript(
  pkg: PsadtStudioPackage,
  phase: DeploymentPhase,
  actions: PackageAction[],
): string {
  const override = pkg.deploymentOverrides?.[phase];
  if (override?.mode === "manual") return override.manualScript;
  return suggestPhaseScript(phase, actions);
}

/** First executable PSADT line from a generated phase body. */
export function extractPrimaryPsadtLine(script: string): string {
  for (const raw of script.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    if (/^Start-ADT|^Set-ADT|^Remove-ADT|^Copy-ADT|^New-ADT|^Write-ADT/.test(line)) {
      return line;
    }
  }
  const trimmed = script.trim();
  if (!trimmed || trimmed.startsWith("#")) return "—";
  return trimmed.split(/\r?\n/)[0]?.trim() ?? "—";
}

export interface CommandPreview {
  deploymentInstall: string;
  deploymentUninstall: string;
  deploymentRepair: string;
  psadtInstall: string;
  psadtUninstall: string;
  psadtRepair: string;
  registryTrackingSummary: string;
}

export function buildCommandPreview(pkg: PsadtStudioPackage): CommandPreview {
  const installScript = resolvedPhaseScript(pkg, "install", pkg.installActions);
  const uninstallScript = resolvedPhaseScript(pkg, "uninstall", pkg.uninstallActions);
  const repairEnabled = pkg.arguments.repair.enabled || pkg.customization.enableRepair;
  const repairScript = repairEnabled
    ? resolvedPhaseScript(pkg, "repair", pkg.repairActions)
    : "";

  const company = pkg.registryTracking.companyName.trim() || "Company";
  const app = pkg.registryTracking.applicationName.trim() || pkg.metadata.applicationName.trim();
  const version = pkg.metadata.version.trim();
  const regKey = registryDetectionKey(company, app);

  return {
    deploymentInstall: DEPLOYMENT_INSTALL_CMD,
    deploymentUninstall: DEPLOYMENT_UNINSTALL_CMD,
    deploymentRepair: repairEnabled ? DEPLOYMENT_REPAIR_CMD : "Not enabled",
    psadtInstall: extractPrimaryPsadtLine(installScript),
    psadtUninstall: extractPrimaryPsadtLine(uninstallScript),
    psadtRepair: repairEnabled ? extractPrimaryPsadtLine(repairScript) : "Not enabled",
    registryTrackingSummary: pkg.registryTracking.enabled
      ? `${regKey} → InstallStatus = Installed, Version = ${version || "<version>"}`
      : "Registry tracking disabled",
  };
}

export interface PsadtScriptSections {
  install: string;
  uninstall: string;
  repair: string;
  registry: string;
  full: string;
}

/** Extract major sections from a generated Invoke-AppDeployToolkit.ps1 for preview. */
export function extractPsadtScriptSections(script: string): PsadtScriptSections {
  const sliceBetween = (start: RegExp, end: RegExp): string => {
    const m = script.match(new RegExp(`${start.source}[\\s\\S]*?(?=${end.source}|$)`, "m"));
    return m?.[0]?.trim() ?? "";
  };

  return {
    install: sliceBetween(
      /## <Perform Installation tasks here>/,
      /## <Perform Uninstallation tasks here>/,
    ),
    uninstall: sliceBetween(
      /## <Perform Uninstallation tasks here>/,
      /## <Perform Repair tasks here>|## <Perform Post-Repair tasks here>/,
    ),
    repair: sliceBetween(
      /## <Perform Repair tasks here>/,
      /## <Perform Post-Repair tasks here>|## <Perform Post-Uninstallation tasks here>/,
    ),
    registry: (() => {
      const idx = script.indexOf("Post-install registry tracking");
      if (idx < 0) return "";
      return script.slice(idx, idx + 1200).trim();
    })(),
    full: script,
  };
}
