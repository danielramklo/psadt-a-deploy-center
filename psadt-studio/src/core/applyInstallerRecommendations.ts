import type { InstallExeAction, InstallMsiAction } from "../types/actions";
import type { PsadtStudioPackage } from "../types/package";
import { createAction, touchPackage } from "./packageFactory";
import type { InstallerAnalysisReport } from "./installerAnalysis";
import { createRegistryDetectionRules } from "./registryDetection";
import { createDefaultCustomization } from "../types/customization";

/**
 * Applies analysis recommendations to the current package (install/uninstall/repair,
 * detection, registry tracking, silent switches). Does not overwrite description if
 * the user already edited it heavily — only fills empty description.
 */
export function applyInstallerRecommendations(
  pkg: PsadtStudioPackage,
  report: InstallerAnalysisReport,
  companyName: string,
): PsadtStudioPackage {
  const company =
    pkg.registryTracking.companyName.trim() || companyName.trim() || "Ramklo";
  const appName = pkg.metadata.applicationName.trim() || "Application";
  const version = pkg.metadata.version.trim() || "1.0.0";
  const detectionRules = createRegistryDetectionRules(
    company,
    appName,
    version,
    false,
  );

  if (pkg.msiMetadata?.productCode) {
    detectionRules.push({
      id: crypto.randomUUID(),
      type: "msiProductCode",
      label: `MSI ProductCode (valfri): ${pkg.msiMetadata.productCode}`,
      enabled: false,
      productCode: pkg.msiMetadata.productCode,
    });
  }

  const baseRegistry = {
    enabled: true,
    companyName: company,
    applicationName: appName,
    uninstallMode: pkg.registryTracking.uninstallMode ?? "removeKey",
  };

  const customization = {
    ...createDefaultCustomization(),
    ...pkg.customization,
    showPostInstallMessage: false,
    enableRepair: Boolean(pkg.msiMetadata?.productCode),
  };

  const metadata = {
    ...pkg.metadata,
    restartBehavior: "BasedOnExitCode" as const,
    description:
      pkg.metadata.description.trim() ||
      `${appName} ${version} — ${report.knownNotes}`,
    descriptionSource: `Rekommendationer tillämpade (${report.installerType}, ${report.confidence} confidence)`,
  };

  const msiFile = pkg.sourceFiles.find((f) => f.kind === "msi");
  const exeFile = pkg.sourceFiles.find((f) => f.kind === "exe");

  if (pkg.msiMetadata && msiFile) {
    const meta = pkg.msiMetadata;
    const installMsi = createAction("installMsi", `Install ${appName}`) as InstallMsiAction;
    installMsi.fileName = meta.fileName;
    installMsi.productCode = meta.productCode;
    installMsi.additionalParameters = "/qn /norestart";

    const uninstallMsi = createAction("installMsi", `Uninstall ${appName}`) as InstallMsiAction;
    uninstallMsi.fileName = meta.fileName;
    uninstallMsi.productCode = meta.productCode;
    uninstallMsi.additionalParameters = "/qn";

    const repairMsi = createAction("installMsi", `Repair ${appName}`) as InstallMsiAction;
    repairMsi.fileName = meta.fileName;
    repairMsi.productCode = meta.productCode;
    repairMsi.additionalParameters = "/qn /norestart";

    return touchPackage({
      ...pkg,
      metadata,
      registryTracking: baseRegistry,
      customization,
      detectionRules,
      installActions: [installMsi],
      uninstallActions: [uninstallMsi],
      repairActions: meta.productCode ? [repairMsi] : [],
      buildSettings: {
        ...pkg.buildSettings,
        deploymentFolderName: `${appName.replace(/[<>:"/\\|?*]/g, "_")}-Deployment`,
      },
    });
  }

  if (exeFile) {
    const switches =
      pkg.silentSwitchVerification?.suggestedSwitch?.trim() ||
      report.silentSwitch?.switches?.trim() ||
      "";
    const installExe = createAction("installExe", `Install ${appName}`) as InstallExeAction;
    installExe.fileName = exeFile.fileName;
    installExe.silentArguments = switches;
    installExe.waitForChildProcesses = true;
    exeFile.silentSwitches = switches;

    return touchPackage({
      ...pkg,
      packageMode: "exe",
      silentSwitchVerification: pkg.silentSwitchVerification,
      metadata,
      registryTracking: baseRegistry,
      customization,
      detectionRules,
      sourceFiles: pkg.sourceFiles.map((f) =>
        f.id === exeFile.id ? { ...f, silentSwitches: switches } : f,
      ),
      installActions: [installExe],
      uninstallActions: pkg.uninstallActions.length
        ? pkg.uninstallActions
        : [],
      repairActions: [],
      buildSettings: {
        ...pkg.buildSettings,
        deploymentFolderName: `${appName.replace(/[<>:"/\\|?*]/g, "_")}-Deployment`,
      },
    });
  }

  return touchPackage({
    ...pkg,
    metadata,
    registryTracking: baseRegistry,
    customization,
    detectionRules,
  });
}
