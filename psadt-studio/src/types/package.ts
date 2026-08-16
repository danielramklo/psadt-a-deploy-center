import type { PackageAction } from "./actions";
import type { DetectionRule } from "./detection";
import type { PortalIcon } from "./portalIcon";
import { createEmptyPortalIcon } from "./portalIcon";
import type { RegistryTrackingSettings } from "./registryTracking";
import { createDefaultRegistryTracking } from "./registryTracking";
import type { PsadtGlobalBranding } from "./settings";
import type { PackageCustomization } from "./customization";
import { createDefaultCustomization } from "./customization";
import type { SilentSwitchVerificationResult } from "../core/silentSwitch/types";
import type { DeploymentOverrides } from "./deploymentOverrides";
import type { PackageVariable } from "./variables";
import type { PackageArguments } from "./arguments";
import type { BuildHistoryEntry } from "./buildHistory";
import type { PackageReleaseNote } from "../core/releaseNotes";

export const PACKAGE_SCHEMA_VERSION = "1.0" as const;
export const PACKAGE_JSON_FILENAME = "deploycenter.json";
/** Legacy PackageForge project file. */
export const LEGACY_PACKAGE_FORGE_FILENAME = "packageforge.json";
/** Legacy PSADT Studio project file. */
export const LEGACY_PACKAGE_PSADT_FILENAME = "package.psadtstudio.json";
/** @deprecated use LEGACY_PACKAGE_PSADT_FILENAME */
export const LEGACY_PACKAGE_JSON_FILENAME = LEGACY_PACKAGE_PSADT_FILENAME;

export type DescriptionVerification =
  | "official"
  | "trusted-third-party"
  | "uncertain"
  | "manual";

export interface ProductDescriptionMeta {
  shortDescription: string;
  longDescription?: string;
  sourceUrl?: string;
  sourceTitle?: string;
  verificationStatus: DescriptionVerification;
  matchedProductName?: string;
  matchedPublisher?: string;
  fetchedAt?: string;
}

export type Architecture = "x86" | "x64" | "AnyCPU";
export type InstallBehavior = "System" | "User";
export type RestartBehavior =
  | "None"
  | "Soft"
  | "Hard"
  | "BasedOnExitCode";

export interface PackageMetadata {
  applicationName: string;
  version: string;
  publisher: string;
  architecture: Architecture;
  installBehavior: InstallBehavior;
  restartBehavior: RestartBehavior;
  description: string;
  outputFolder: string;
}

export type SourceFileKind =
  | "msi"
  | "exe"
  | "msix"
  | "msp"
  | "ps1"
  | "reg"
  | "cmd"
  | "bat"
  | "zip"
  | "folder"
  | "file";

export interface SourceFile {
  id: string;
  path: string;
  fileName: string;
  kind: SourceFileKind;
  sizeBytes?: number;
  productCode?: string;
  silentSwitches?: string;
}

export interface BuildSettings {
  psadtModulePath: string;
  intuneWinAppUtilPath: string;
  deploymentFolderName: string;
  runValidationOnExport: boolean;
}

export interface IntuneGraphSettings {
  tenantId: string;
  clientId: string;
  authMethod: "Device Code Flow";
  scopePreview: string;
  enabled: boolean;
}

export interface AppSettings {
  recentPackages: RecentPackageEntry[];
  defaultOutputFolder: string;
  psadtModulePath: string;
  intuneWinAppUtilPath: string;
  confirmBeforePowerShell: boolean;
  companyName: string;
  psadtBranding: PsadtGlobalBranding;
  intuneGraph: IntuneGraphSettings;
  /** Root of the program/package repository. */
  repositoryRoot: string;
}

export function createDefaultIntuneGraphSettings(): IntuneGraphSettings {
  return {
    tenantId: "",
    clientId: "",
    authMethod: "Device Code Flow",
    scopePreview: "DeviceManagementApps.ReadWrite.All",
    enabled: false,
  };
}

export interface RecentPackageEntry {
  path: string;
  applicationName: string;
  lastOpenedAt: string;
}

export type PackageMode = "msi" | "exe" | "advanced";

export interface MsiMetadata {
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

export interface PsadtStudioPackage {
  schemaVersion: typeof PACKAGE_SCHEMA_VERSION;
  id: string;
  createdAt: string;
  updatedAt: string;
  metadata: PackageMetadata;
  sourceFiles: SourceFile[];
  installActions: PackageAction[];
  uninstallActions: PackageAction[];
  detectionRules: DetectionRule[];
  buildSettings: BuildSettings;
  packageMode: PackageMode;
  msiMetadata?: MsiMetadata;
  portalIcon: PortalIcon;
  registryTracking: RegistryTrackingSettings;
  customization: PackageCustomization;
  repairActions: PackageAction[];
  deploymentOverrides: DeploymentOverrides;
  customizationNotes: string;
  descriptionSource?: string;
  descriptionMeta?: ProductDescriptionMeta;
  lastExportPath?: string;
  projectPath?: string;
  isDirty: boolean;
  silentSwitchVerification?: SilentSwitchVerificationResult;
  /** Repository tag used to match this package in the program repository. */
  repositoryTag: string;
  /** Structured install/uninstall/repair arguments. */
  arguments: PackageArguments;
  /** User-defined variables usable as {Token} in arguments. */
  variables: PackageVariable[];
  /** Chronological build history (most recent last). */
  buildHistory: BuildHistoryEntry[];
  /** Path to the last produced .intunewin file. */
  intuneWinPath?: string;
  /** Guided testing / staged rollout status, keyed by step id. */
  testing?: TestingStatus;
  /** Answers captured by the guided intake at package creation. */
  intake?: IntakeAnswers;
  /** Per-package release history (most recent last). */
  releaseNotes?: PackageReleaseNote[];
}

export interface IntakeAnswers {
  installerType?: string;
  context?: "System" | "User";
  showUi?: boolean;
  uninstallInPortal?: boolean;
  needsLicenseOrServer?: boolean;
  createsDesktopShortcuts?: boolean;
  removeDesktopShortcuts?: boolean;
  requiresPrerequisites?: boolean;
  createStartMenuShortcut?: boolean;
  isUpdate?: boolean;
  keepDesktopClean?: boolean;
}

export type TestStepStatus = "notStarted" | "passed" | "failed" | "skipped";

export interface TestingStatus {
  steps: Record<string, TestStepStatus>;
  notes?: string;
}

export interface TestStepDef {
  id: string;
  label: string;
  hint: string;
}

export const TESTING_STEPS: TestStepDef[] = [
  { id: "localVm", label: "Local VM test", hint: "Install on a clean test VM or snapshot." },
  { id: "silentInstall", label: "Silent install test", hint: "Invoke-AppDeployToolkit.exe -DeploymentType Install -DeployMode Silent" },
  { id: "silentUninstall", label: "Silent uninstall test", hint: "Invoke-AppDeployToolkit.exe -DeploymentType Uninstall -DeployMode Silent" },
  { id: "repair", label: "Repair test", hint: "Only if repair is enabled." },
  { id: "systemContext", label: "SYSTEM context test", hint: "Run as SYSTEM (PsExec / Invoke-CommandAs) on a test VM." },
  { id: "intuneTest", label: "Intune test group", hint: "Deploy to a small Intune test group." },
  { id: "pilot", label: "Pilot group", hint: "Roll out to pilot users." },
  { id: "production", label: "Production rollout", hint: "Full production deployment." },
];

export { createEmptyPortalIcon, createDefaultRegistryTracking, createDefaultCustomization };
