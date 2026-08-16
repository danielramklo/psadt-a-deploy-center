import type { PsadtStudioPackage } from "../types/package";

export interface ReadyCheck {
  id: string;
  label: string;
  passed: boolean;
  weight: number;
  hint: string;
}

export type ReadyLevel = "Ready" | "Needs Review" | "High Risk";

export interface ReadyScoreResult {
  score: number;
  level: ReadyLevel;
  checks: ReadyCheck[];
  /** Short labels for failing checks, for badges in the library. */
  issues: string[];
}

export function computeReadyScore(pkg: PsadtStudioPackage): ReadyScoreResult {
  const hasDetection = pkg.detectionRules.some((r) => r.enabled);
  const hasUninstall = pkg.uninstallActions.length > 0 || !!pkg.arguments.uninstall.productCode || !!pkg.arguments.uninstall.msiArguments || !!pkg.arguments.uninstall.exeUninstallArguments;
  const hasRepair = pkg.arguments.repair.enabled || pkg.repairActions.length > 0;
  const hasDescription = !!pkg.metadata.description?.trim();
  const hasIcon = !!pkg.portalIcon.path?.trim();
  const hasIntuneWin = !!pkg.intuneWinPath?.trim();
  const hasRegistryTracking = pkg.registryTracking.enabled;
  const hasVersion = !!pkg.metadata.version?.trim();
  const testing = pkg.testing?.steps ?? {};
  const anyTested = Object.values(testing).some((s) => s === "passed");

  const checks: ReadyCheck[] = [
    { id: "detection", label: "Detection rule", passed: hasDetection, weight: 18, hint: "Add a detection rule (ProductCode or Registry Tracking + Version)." },
    { id: "uninstall", label: "Uninstall defined", passed: hasUninstall, weight: 14, hint: "Define an uninstall action or ProductCode." },
    { id: "repair", label: "Repair defined", passed: hasRepair, weight: 8, hint: "Enable repair if the installer supports it." },
    { id: "documentation", label: "Description / docs", passed: hasDescription, weight: 10, hint: "Add a product description for the Company Portal." },
    { id: "icon", label: "Company Portal icon", passed: hasIcon, weight: 8, hint: "Add an application icon." },
    { id: "intunewin", label: "IntuneWin built", passed: hasIntuneWin, weight: 12, hint: "Build the .intunewin package." },
    { id: "registry", label: "Registry tracking", passed: hasRegistryTracking, weight: 12, hint: "Enable registry tracking for reliable detection." },
    { id: "version", label: "Version tracking", passed: hasVersion, weight: 8, hint: "Set the application version." },
    { id: "testing", label: "Tested", passed: anyTested, weight: 10, hint: "Mark at least one test step as passed." },
  ];

  const total = checks.reduce((s, c) => s + c.weight, 0);
  const earned = checks.reduce((s, c) => s + (c.passed ? c.weight : 0), 0);
  const score = Math.round((earned / total) * 100);

  let level: ReadyLevel;
  if (score >= 85) level = "Ready";
  else if (score >= 60) level = "Needs Review";
  else level = "High Risk";

  const issues: string[] = [];
  if (!hasDetection) issues.push("Missing Detection");
  if (!hasIcon) issues.push("Missing Icon");
  if (!hasRepair) issues.push("No Repair");
  if (!hasIntuneWin) issues.push("No IntuneWin");
  if (!hasUninstall) issues.push("No Uninstall");

  return { score, level, checks, issues };
}

export function readyLevelClass(level: ReadyLevel): string {
  switch (level) {
    case "Ready":
      return "ok";
    case "Needs Review":
      return "warn";
    default:
      return "err";
  }
}
