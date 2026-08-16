import type { ActionType, PackageAction } from "../types/actions";
import { createEmptyPortalIcon } from "../types/portalIcon";
import { createDefaultRegistryTracking } from "../types/registryTracking";
import { createDefaultCustomization } from "../types/customization";
import {
  createDefaultDeploymentOverrides,
  normalizeDeploymentOverrides,
} from "../types/deploymentOverrides";
import { createDefaultArguments, normalizeArguments } from "../types/arguments";
import type {
  BuildSettings,
  PackageMetadata,
  PsadtStudioPackage,
  SourceFile,
  SourceFileKind,
} from "../types/package";
import { PACKAGE_SCHEMA_VERSION } from "../types/package";

export function createActionId(): string {
  return crypto.randomUUID();
}

export function createPackageId(): string {
  return crypto.randomUUID();
}

export function inferSourceFileKind(fileName: string): SourceFileKind {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  const map: Record<string, SourceFileKind> = {
    msi: "msi",
    exe: "exe",
    msix: "msix",
    msp: "msp",
    ps1: "ps1",
    reg: "reg",
    cmd: "cmd",
    bat: "bat",
    zip: "zip",
  };
  return map[ext] ?? "file";
}

export function createDefaultMetadata(): PackageMetadata {
  return {
    applicationName: "",
    version: "",
    publisher: "",
    architecture: "x64",
    installBehavior: "System",
    restartBehavior: "BasedOnExitCode",
    description: "",
    outputFolder: "",
  };
}

export function createDefaultBuildSettings(): BuildSettings {
  return {
    psadtModulePath: "",
    intuneWinAppUtilPath: "",
    deploymentFolderName: "",
    runValidationOnExport: true,
  };
}

export function createEmptyPackage(): PsadtStudioPackage {
  const now = new Date().toISOString();
  const metadata = createDefaultMetadata();
  return {
    schemaVersion: PACKAGE_SCHEMA_VERSION,
    id: createPackageId(),
    createdAt: now,
    updatedAt: now,
    metadata,
    sourceFiles: [],
    installActions: [],
    uninstallActions: [],
    detectionRules: [],
    buildSettings: {
      ...createDefaultBuildSettings(),
      deploymentFolderName: "App-Deployment",
    },
    packageMode: "msi",
    portalIcon: createEmptyPortalIcon(),
    registryTracking: createDefaultRegistryTracking(),
    customization: createDefaultCustomization(),
    repairActions: [],
    deploymentOverrides: createDefaultDeploymentOverrides(),
    customizationNotes: "",
    isDirty: false,
    repositoryTag: "",
    arguments: createDefaultArguments(),
    variables: [],
    buildHistory: [],
  };
}

export function createAction(type: ActionType, label?: string): PackageAction {
  const id = createActionId();
  const base = { id, label: label ?? type, enabled: true };

  switch (type) {
    case "installMsi":
      return {
        ...base,
        type,
        label: label ?? "Install MSI",
        fileName: "",
        productCode: "",
        transforms: "",
        additionalParameters: "",
        repairFromSource: false,
      };
    case "installExe":
      return {
        ...base,
        type,
        label: label ?? "Install EXE",
        fileName: "",
        silentArguments: "/silent /norestart",
        workingDirectory: "",
        waitForChildProcesses: true,
      };
    case "runPowerShell":
      return {
        ...base,
        type,
        label: label ?? "Run script",
        scriptPath: "",
        arguments: "",
      };
    case "copyFile":
      return {
        ...base,
        type,
        label: label ?? "Copy file",
        sourceFileName: "",
        destinationPath: "",
        overwrite: true,
      };
    case "copyFolder":
      return {
        ...base,
        type,
        label: label ?? "Copy folder",
        sourceFolderName: "",
        destinationPath: "",
        recurse: true,
      };
    case "createFolder":
      return { ...base, type, label: label ?? "Create folder", path: "" };
    case "deleteFile":
      return { ...base, type, label: label ?? "Delete file", path: "" };
    case "deleteFolder":
      return {
        ...base,
        type,
        label: label ?? "Delete folder",
        path: "",
        recurse: true,
      };
    case "setRegistry":
      return {
        ...base,
        type,
        label: label ?? "Set registry",
        key: "HKLM:\\Software\\Contoso\\SampleApp",
        name: "Installed",
        value: "1",
        valueType: "DWord",
        wow6432Node: false,
      };
    case "removeRegistry":
      return {
        ...base,
        type,
        label: label ?? "Remove registry",
        key: "",
        name: "",
        recurse: false,
      };
    case "stopProcess":
      return {
        ...base,
        type,
        label: label ?? "Stop process",
        processName: "",
        force: true,
      };
    case "closeApplication":
      return {
        ...base,
        type,
        label: label ?? "Close application",
        processName: "",
        promptMessage: "Please close the application before installation continues.",
      };
    case "createShortcut":
      return {
        ...base,
        type,
        label: label ?? "Create shortcut",
        targetPath: "",
        shortcutPath: "",
        arguments: "",
        iconLocation: "",
      };
    case "removeShortcut":
      return {
        ...base,
        type,
        label: label ?? "Remove shortcut",
        shortcutPath: "",
      };
    case "startService":
      return { ...base, type, label: label ?? "Start service", name: "" };
    case "stopService":
      return { ...base, type, label: label ?? "Stop service", name: "" };
    case "customPowerShell":
      return {
        ...base,
        type,
        label: label ?? "Custom command",
        code: "Write-ADTLogEntry -Message 'Custom action' -Severity 1",
      };
    default:
      return {
        ...base,
        type: "customPowerShell",
        label: "Custom",
        code: "",
      };
  }
}

export function createSourceFile(path: string, fileName: string): SourceFile {
  return {
    id: createActionId(),
    path,
    fileName,
    kind: inferSourceFileKind(fileName),
  };
}

export function touchPackage(pkg: PsadtStudioPackage): PsadtStudioPackage {
  return {
    ...pkg,
    updatedAt: new Date().toISOString(),
    isDirty: true,
  };
}

export function serializePackage(pkg: PsadtStudioPackage): string {
  const { isDirty: _isDirty, ...persisted } = pkg;
  return JSON.stringify(persisted, null, 2);
}

export function deserializePackage(json: string): PsadtStudioPackage {
  const parsed = JSON.parse(json) as Partial<PsadtStudioPackage> & {
    branding?: unknown;
  };
  const base = createEmptyPackage();
  return {
    ...base,
    ...parsed,
    schemaVersion: PACKAGE_SCHEMA_VERSION,
    metadata: { ...base.metadata, ...parsed.metadata },
    buildSettings: { ...base.buildSettings, ...parsed.buildSettings },
    portalIcon: { ...base.portalIcon, ...parsed.portalIcon },
    registryTracking: {
      ...base.registryTracking,
      ...parsed.registryTracking,
    },
    customization: {
      ...base.customization,
      ...parsed.customization,
    },
    repairActions: parsed.repairActions ?? [],
    deploymentOverrides: normalizeDeploymentOverrides(parsed.deploymentOverrides),
    packageMode: parsed.packageMode ?? base.packageMode,
    customizationNotes: parsed.customizationNotes ?? "",
    descriptionSource: parsed.descriptionSource,
    descriptionMeta: parsed.descriptionMeta,
    repositoryTag: parsed.repositoryTag ?? "",
    arguments: normalizeArguments(parsed.arguments),
    variables: parsed.variables ?? [],
    buildHistory: parsed.buildHistory ?? [],
    intuneWinPath: parsed.intuneWinPath,
    isDirty: false,
  };
}
