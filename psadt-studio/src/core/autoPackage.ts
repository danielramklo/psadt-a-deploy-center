import type { PsadtStudioPackage } from "../types/package";
import type { InstallerAnalysisReport } from "./installerAnalysis";
import { applyInstallerRecommendations } from "./applyInstallerRecommendations";
import { buildAdvisorResult, applyAdvisorRecommendations } from "./packagingAdvisor";
import { matchKnownPackage } from "./knowledgeBase";
import { computeReadyScore } from "./readyScore";
import type { ReadyScoreResult } from "./readyScore";
import { touchPackage } from "./packageFactory";

export interface AutoPackageDecision {
  area: string;
  value: string;
  source: string;
}

export interface AutoPackageResult {
  pkg: PsadtStudioPackage;
  decisions: AutoPackageDecision[];
  score: ReadyScoreResult;
  knownPackageName: string | null;
}

interface AutoOptions {
  companyName: string;
  defaultOutputFolder?: string;
  psadtModulePath?: string;
}

/**
 * Fully configure a package from an analyzed installer with zero manual input:
 * install/uninstall/repair actions, detection, registry tracking, arguments,
 * reboot behaviour and documentation metadata. Returns the configured package
 * plus the list of decisions taken and an Intune Ready Score.
 */
export function autoConfigurePackage(
  basePkg: PsadtStudioPackage,
  report: InstallerAnalysisReport,
  options: AutoOptions,
): AutoPackageResult {
  const company = options.companyName || "Ramklo";
  const decisions: AutoPackageDecision[] = [];

  // 1. Apply installer analysis recommendations (actions, detection, registry).
  let pkg = applyInstallerRecommendations(basePkg, report, company);
  decisions.push({
    area: "Installer",
    value: report.installerType,
    source: `Installer analysis (${report.confidence} confidence)`,
  });

  // 2. Layer the Packaging Advisor on top (known-package best practices).
  const advisor = buildAdvisorResult(pkg);
  const known = matchKnownPackage(pkg);
  pkg = applyAdvisorRecommendations(pkg, advisor);

  decisions.push({
    area: "Install action",
    value: advisor.installAction,
    source: advisor.source,
  });
  decisions.push({
    area: "Install arguments",
    value: advisor.installArguments || "(installer default)",
    source: advisor.source,
  });
  decisions.push({
    area: "Detection",
    value: `${advisor.detection.method} → ${advisor.detection.intuneMethod}`,
    source: advisor.detection.reasoning.slice(0, 80) + "…",
  });
  decisions.push({
    area: "Registry tracking",
    value: pkg.registryTracking.enabled ? "Enabled" : "Disabled",
    source: "DeployCenter managed tracking",
  });
  decisions.push({
    area: "Reboot behaviour",
    value: advisor.rebootBehaviour,
    source: advisor.source,
  });
  if (advisor.requirements.length) {
    decisions.push({
      area: "Requirements",
      value: advisor.requirements.join(", "),
      source: known ? "Knowledge base" : "Architecture / OS heuristics",
    });
  }
  if (known) {
    decisions.push({
      area: "Known package",
      value: known.name,
      source: "Community Knowledge Base",
    });
  }

  // 3. Apply machine-wide defaults so the package is build-ready.
  pkg = touchPackage({
    ...pkg,
    metadata: {
      ...pkg.metadata,
      outputFolder: pkg.metadata.outputFolder || options.defaultOutputFolder || pkg.metadata.outputFolder,
    },
    buildSettings: {
      ...pkg.buildSettings,
      psadtModulePath: pkg.buildSettings.psadtModulePath || options.psadtModulePath || "",
    },
    registryTracking: {
      ...pkg.registryTracking,
      companyName: pkg.registryTracking.companyName || company,
    },
  });

  const score = computeReadyScore(pkg);

  return {
    pkg,
    decisions,
    score,
    knownPackageName: known?.name ?? null,
  };
}
