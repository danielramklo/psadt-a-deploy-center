export type DeploymentPlatform = "intune" | "sccm" | "both";
export type InstallContext = "system" | "user" | "auto";
export type InstallScope = "machine" | "user" | "auto";
export type InstallerType = "msi" | "exe" | "msix" | "script" | "unknown";

export type FilePurpose =
  | "installer"
  | "license"
  | "config"
  | "script"
  | "icon"
  | "transform"
  | "certificate"
  | "other";

export interface PackageFile {
  fileName: string;
  relativePath: string;
  sourcePath?: string;
  purpose?: FilePurpose;
}

export interface PackagingInput {
  appName: string;
  vendor?: string;
  version?: string;
  installerFileName: string;
  installerPath?: string;
  installerType: InstallerType;
  documentationUrl?: string;
  userInstructions?: string;
  licenseFiles?: PackageFile[];
  additionalFiles?: PackageFile[];
  serverAddress?: string;
  installFolderHint?: string;
  companyName?: string;
  installContext: InstallContext;
  installScope: InstallScope;
  deploymentPlatform: DeploymentPlatform;
  /** When true, license/config is copied to local ProgramData staging instead of left on UNC. */
  stageFilesLocally?: boolean;
}

/** How confident we are about a recommendation or detected value. */
export type SourceConfidence =
  | "vendor-confirmed"
  | "external-confirmed"
  | "generic"
  | "uncertain";

export type WarningSeverity = "info" | "warning" | "critical";

export interface PackagingWarning {
  id: string;
  severity: WarningSeverity;
  title: string;
  detail: string;
  recommendation?: string;
}

export type DetectionRuleType = "file" | "folder" | "registry" | "msiProductCode" | "script";

export interface DetectionRule {
  id: string;
  type: DetectionRuleType;
  summary: string;
  /** Path, registry key, or product code depending on type. */
  value: string;
  /** Optional secondary value (registry value name, expected value, etc.). */
  detail?: string;
  /** True when this rule cannot be trusted until a test install confirms it. */
  mustVerifyAfterTest: boolean;
  recommended: boolean;
}

export type PackageStepKind =
  | "copy"
  | "createDir"
  | "registry"
  | "execute"
  | "removeDir"
  | "removeRegistry"
  | "note";

export interface PackageStep {
  id: string;
  kind: PackageStepKind;
  description: string;
  /** Generated PowerShell / PSADT line(s) for this step. */
  command?: string;
  sourceRef?: string;
}

export interface SourceReference {
  id: string;
  label: string;
  detail: string;
  url?: string;
  confidence: SourceConfidence;
}

export type ExitBehavior =
  | "success"
  | "softReboot"
  | "hardReboot"
  | "retry"
  | "failed";

export interface ExitCodeRule {
  code: number;
  meaning: string;
  intuneBehavior: ExitBehavior;
  sccmBehavior: ExitBehavior;
}

export type IntuneInstallBehavior = "system" | "user";

export interface IntuneDeploymentInstructions {
  appType: string;
  installBehavior: IntuneInstallBehavior;
  restartBehavior: string;
  installCommand: string;
  uninstallCommand: string;
  operatingSystem: string;
  architecture: string;
  detectionRules: DetectionRule[];
  detectionScript?: string;
  returnCodes: ExitCodeRule[];
  notes: string[];
}

export type SccmDeploymentType = "Script Installer" | "MSI" | "Windows app (Win32)";

export interface SccmDeploymentInstructions {
  deploymentType: SccmDeploymentType;
  installationBehavior: string;
  logonRequirement: string;
  programVisibility: string;
  maxRunTimeMinutes: number;
  installCommand: string;
  uninstallCommand: string;
  detectionMethods: string[];
  detectionScript?: string;
  recommendedCollection: "Device Collection" | "User Collection";
  recommendedPurpose: "Available" | "Required" | "Available or Required";
  notes: string[];
}

export interface PackagingAnalysis {
  appName: string;
  vendor?: string;
  version?: string;
  installerType: InstallerType;
  recommendedContext: "system" | "user";
  recommendedScope: "machine" | "user";
  contextConfidence: SourceConfidence;

  requiresPreCopy: boolean;
  requiresUserProfile: boolean;
  requiresSystemProfileDesktop?: boolean;
  requiresNetworkAccess: boolean;
  requiresLicenseFile: boolean;
  requiresRegistry: boolean;
  requiresConfigFile: boolean;

  silentSource: SilentSourceAssessment;
  installCommand: string;
  uninstallCommand?: string;
  repairCommand?: string;

  /** Local staging path recommended for endpoint deployment, when applicable. */
  recommendedStagingPath?: string;

  detectionRules: DetectionRule[];
  preInstallSteps: PackageStep[];
  installSteps: PackageStep[];
  postInstallSteps: PackageStep[];

  warnings: PackagingWarning[];
  intuneInstructions?: IntuneDeploymentInstructions;
  sccmInstructions?: SccmDeploymentInstructions;
  sourceReferences: SourceReference[];
  exitCodes: ExitCodeRule[];

  /** Matched known-complex-app profile id, if any (e.g. "monitor-erp"). */
  matchedProfileId?: string;
}

export interface SilentSourceAssessment {
  proposedCommand: string;
  silentSwitch: string;
  confidence: SourceConfidence;
  statusLabel: string;
  source: string;
  sourceUrl?: string;
  notes: string;
  /** True when no trustworthy source was found and the switch is a guess. */
  isGuess: boolean;
}

export interface PackagingChecklistItem {
  id: string;
  label: string;
  status: "ok" | "warn" | "todo";
  detail: string;
}
