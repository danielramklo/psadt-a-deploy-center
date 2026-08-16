import type { InstallMsiAction } from "../types/actions";

import type { MsiMetadata, PsadtStudioPackage } from "../types/package";

import { createAction, createSourceFile, touchPackage } from "./packageFactory";

import { suggestPhaseScript } from "./codeGenerator";

import type { DetectionRule } from "../types/detection";

import { buildDescriptionFromMsi } from "./descriptionHelper";

import { createRegistryDetectionRules } from "./registryDetection";



export interface MsiMetadataInput {

  productName: string;

  productVersion: string;

  manufacturer: string;

  productCode: string;

  upgradeCode: string;

  fileName: string;

  filePath: string;

  comments?: string;

  subject?: string;

  description?: string;

}

function chooseSingleInstallerFile(
  files: PsadtStudioPackage["sourceFiles"],
  kind: "msi" | "exe",
): string {
  const matches = files.filter((f) => f.kind === kind && f.fileName.trim());
  return matches.length === 1 ? matches[0].fileName.trim() : "";
}



export function applyMsiImport(

  pkg: PsadtStudioPackage,

  meta: MsiMetadataInput,

  companyName = "Ramklo",

): PsadtStudioPackage {

  const msiMetadata: MsiMetadata = {

    productName: meta.productName,

    productVersion: meta.productVersion,

    manufacturer: meta.manufacturer,

    productCode: meta.productCode,

    upgradeCode: meta.upgradeCode,

    fileName: meta.fileName,

    filePath: meta.filePath,

    comments: meta.comments,

    subject: meta.subject,

    description: meta.description,

  };



  const appName = meta.productName || meta.fileName.replace(/\.msi$/i, "");

  const version = meta.productVersion || "1.0.0";

  const publisher = meta.manufacturer || "";



  const sourceFile = createSourceFile(meta.filePath, meta.fileName);

  sourceFile.kind = "msi";

  sourceFile.productCode = meta.productCode;

  sourceFile.silentSwitches = "/qn /norestart";



  const installMsi = createAction("installMsi", `Install ${appName}`) as InstallMsiAction;

  installMsi.fileName = meta.fileName;

  // For install we reference the MSI file; PSADT handles standard silent args.
  // ProductCode is intentionally not set on the install action so the generator
  // never combines -FilePath and -ProductCode.

  installMsi.additionalParameters = "";



  const uninstallMsi = createAction("installMsi", `Uninstall ${appName}`) as InstallMsiAction;

  uninstallMsi.fileName = meta.fileName;

  uninstallMsi.productCode = meta.productCode;

  uninstallMsi.additionalParameters = "";

  const repairMsi = createAction("installMsi", `Repair ${appName}`) as InstallMsiAction;
  repairMsi.fileName = meta.fileName;
  repairMsi.productCode = meta.productCode;
  repairMsi.additionalParameters = "";

  const detectionRules: DetectionRule[] = createRegistryDetectionRules(

    companyName,

    appName,

    version,

    Boolean(version.trim()),

  );



  if (meta.productCode) {

    detectionRules.push({

      id: crypto.randomUUID(),

      type: "msiProductCode",

      label: `MSI ProductCode (fallback): ${meta.productCode}`,

      enabled: false,

      productCode: meta.productCode,

    });

  }



  const safeFolder = appName.replace(/[<>:"/\\|?*]/g, "_").trim() || "App";

  const description = buildDescriptionFromMsi({

    productName: meta.productName,

    productVersion: meta.productVersion,

    manufacturer: meta.manufacturer,

    comments: meta.comments,

    subject: meta.subject,

    description: meta.description,

  });



  return touchPackage({

    ...pkg,

    packageMode: "msi",

    msiMetadata,

    metadata: {

      ...pkg.metadata,

      applicationName: appName,

      version,

      publisher,

      description,

    },

    registryTracking: {

      ...pkg.registryTracking,

      companyName,

      applicationName: appName,

    },

    sourceFiles: [

      ...pkg.sourceFiles.filter((f) => f.fileName !== meta.fileName),

      sourceFile,

    ],

    installActions: [installMsi],

    uninstallActions: [uninstallMsi],

    repairActions: meta.productCode ? [repairMsi] : [],

    detectionRules,

    buildSettings: {

      ...pkg.buildSettings,

      deploymentFolderName: `${safeFolder}-Deployment`,

    },

  });

}



export function applyExeImport(

  pkg: PsadtStudioPackage,

  filePath: string,

  fileName: string,

  companyName = "Ramklo",

): PsadtStudioPackage {

  const sourceFile = createSourceFile(filePath, fileName);

  sourceFile.kind = "exe";

  sourceFile.silentSwitches = "";



  const installExe = createAction("installExe", `Install ${fileName}`);

  if (installExe.type === "installExe") {

    installExe.fileName = fileName;

    installExe.silentArguments = "";

  }



  const appName = fileName.replace(/\.exe$/i, "");



  return touchPackage({

    ...pkg,

    packageMode: "exe",

    metadata: {

      ...pkg.metadata,

      applicationName: appName,

      description:

        pkg.metadata.description ||

        `${appName} installation package for managed deployment via Microsoft Intune or Configuration Manager.`,

    },

    registryTracking: {

      ...pkg.registryTracking,

      companyName,

      applicationName: appName,

    },

    sourceFiles: [

      ...pkg.sourceFiles.filter((f) => f.fileName !== fileName),

      sourceFile,

    ],

    installActions: [installExe],

    detectionRules: createRegistryDetectionRules(companyName, appName, "", false),

    buildSettings: {

      ...pkg.buildSettings,

      deploymentFolderName: `${appName}-Deployment`,

    },

  });

}



export function getSuggestedInstallPreview(pkg: PsadtStudioPackage): string {
  if (pkg.deploymentOverrides?.install.mode === "manual") {
    return pkg.deploymentOverrides.install.manualScript;
  }
  if (pkg.packageMode === "msi") {
    const selected = chooseSingleInstallerFile(pkg.sourceFiles, "msi");
    if (!selected) {
      return "# Select exactly one MSI installer file before build.";
    }
  }
  if (pkg.packageMode === "exe") {
    const selected = chooseSingleInstallerFile(pkg.sourceFiles, "exe");
    if (!selected) {
      return "# Select exactly one EXE installer file and confirm silent args before build.";
    }
  }
  return suggestPhaseScript("install", pkg.installActions);
}



export function getSuggestedUninstallPreview(pkg: PsadtStudioPackage): string {
  if (pkg.deploymentOverrides?.uninstall.mode === "manual") {
    return pkg.deploymentOverrides.uninstall.manualScript;
  }
  return suggestPhaseScript("uninstall", pkg.uninstallActions);
}



export function isReadyToBuild(pkg: PsadtStudioPackage): {

  ready: boolean;

  missing: string[];

} {

  const missing: string[] = [];

  if (!pkg.sourceFiles.some((f) => f.kind === "msi" || f.kind === "exe")) {

    missing.push("Appfil (MSI/EXE)");

  }

  if (!pkg.metadata.applicationName.trim()) missing.push("Appnamn");

  if (!pkg.installActions.some((a) => a.enabled)) missing.push("Installationssteg");

  if (!pkg.uninstallActions.some((a) => a.enabled) && pkg.packageMode === "msi") {

    missing.push("Avinstallationssteg");

  }

  if (!pkg.detectionRules.some((r) => r.enabled)) missing.push("Detection (rekommenderas)");

  if (!pkg.metadata.outputFolder.trim()) missing.push("Output-mapp");

  return { ready: missing.length === 0, missing };

}


