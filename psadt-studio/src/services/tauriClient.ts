import { invoke } from "@tauri-apps/api/core";



export interface PowerShellInfo {

  shellPath: string;

  shellKind: string;

  versionOutput: string;

}



export interface PowerShellRunRequest {

  script: string;

  workingDirectory?: string;

  confirmed: boolean;

}



export interface PowerShellRunResult {

  exitCode: number;

  stdout: string;

  stderr: string;

  shellPath: string;

  shellKind: string;

}



export interface BrandingAssetCopy {

  sourcePath: string;

  targetFileName: string;

}



export interface MsiMetadata {

  productName: string;

  productVersion: string;

  manufacturer: string;

  productCode: string;

  upgradeCode: string;

  fileName: string;

  filePath: string;

  comments: string;

  subject: string;

  description: string;

}



export interface ExportPackageRequest {

  packageJson: string;

  invokeAppDeployScript: string;

  configPsd1Content?: string;

  detectionScript?: string;

  outputFolder: string;

  deploymentName: string;

  sourceFilePaths: string[];

  brandingAssets: BrandingAssetCopy[];

  portalIconPath?: string;

  portalIconFileName?: string;

  clientLogPath: string;

  packageDocumentation?: string;

  confirmed: boolean;

}

export interface IconSuggestion {
  id: string;
  filePath: string;
  source: string;
  sourceType: string;
}

export interface IconSuggestionsResult {
  suggestions: IconSuggestion[];
  message: string;
  localAttempted: boolean;
}

export async function fetchIconSuggestions(
  productName: string,
  publisher: string,
  installerPath: string | undefined,
  cacheDir: string,
): Promise<IconSuggestionsResult> {
  return invoke<IconSuggestionsResult>("fetch_icon_suggestions_cmd", {
    productName,
    publisher,
    installerPath,
    cacheDir,
  });
}



export async function readMsiMetadata(filePath: string): Promise<MsiMetadata> {

  return invoke<MsiMetadata>("read_msi_metadata_cmd", { filePath });

}



export interface ExportPackageResult {

  deploymentPath: string;

  filesFolder: string;

  packageJsonPath: string;

  clientLogPath: string;

  log: string;

}



export async function getPowerShellInfo(): Promise<PowerShellInfo> {

  return invoke<PowerShellInfo>("get_powershell_info_cmd");

}



export async function runPowerShell(

  request: PowerShellRunRequest,

): Promise<PowerShellRunResult> {

  return invoke<PowerShellRunResult>("run_powershell_cmd", { request });

}



export interface PsParserError {
  line: number;
  message: string;
}

export interface PsParserValidationResult {
  ok: boolean;
  parserAvailable: boolean;
  errors: PsParserError[];
}

export async function validatePowerShellScript(
  script: string,
): Promise<PsParserValidationResult> {
  return invoke<PsParserValidationResult>("validate_powershell_script_cmd", {
    script,
  });
}

export interface ExeSignatureInfo {
  exists: boolean;
  filePath: string;
  fileName: string;
  fileType: string;
  signed: boolean;
  signatureStatus: string;
  publisher: string;
  sha256: string;
  error: string;
}

export async function analyzeExecutableSignature(
  filePath: string,
): Promise<ExeSignatureInfo> {
  return invoke<ExeSignatureInfo>("analyze_executable_signature_cmd", {
    filePath,
  });
}

export interface AsrEventsResult {
  available: boolean;
  text: string;
  error: string;
}

export async function readAsrEvents(): Promise<AsrEventsResult> {
  return invoke<AsrEventsResult>("read_asr_events_cmd");
}

export async function exportPackage(

  request: ExportPackageRequest,

): Promise<ExportPackageResult> {

  return invoke<ExportPackageResult>("export_package_cmd", { request });

}



export async function ensurePsadtTemplate(): Promise<string> {

  return invoke<string>("ensure_psadt_template_cmd_handler");

}



export async function readTextFile(path: string): Promise<string> {

  return invoke<string>("read_text_file", { path });

}



export async function writeTextFile(

  path: string,

  contents: string,

): Promise<void> {

  return invoke("write_text_file_cmd", { path, contents });

}



export async function openPathInExplorer(path: string): Promise<void> {
  const { openPathSafely } = await import("../utils/safeOpen");
  await openPathSafely(path, "folder", "Open in Explorer");
}



export async function extractFileIcon(

  filePath: string,

  outputPath: string,

): Promise<string> {

  return invoke<string>("extract_file_icon_cmd", { filePath, outputPath });

}

export interface OnlineDescriptionResult {
  description: string;
  source: string;
  success: boolean;
  shortDescription: string;
  longDescription: string;
  sourceUrl: string;
  sourceTitle: string;
  verificationStatus: "official" | "trusted-third-party" | "uncertain" | "manual";
  matchedProductName: string;
  matchedPublisher: string;
}

export async function fetchOnlineDescription(
  productName: string,
  publisher: string,
  version: string,
): Promise<OnlineDescriptionResult> {
  return invoke<OnlineDescriptionResult>("fetch_online_description_cmd", {
    productName,
    publisher,
    version,
  });
}

export interface OnlineIconResult {
  iconPath: string;
  source: string;
  success: boolean;
}

export interface InstallerDetectionResult {
  installerType: string;
  confidence: string;
  signals: string[];
  peStrings: string[];
}

export async function detectInstallerFramework(
  filePath: string,
  fileName: string,
): Promise<InstallerDetectionResult> {
  return invoke<InstallerDetectionResult>("detect_installer_framework_cmd", {
    filePath,
    fileName,
  });
}

export interface WebSilentVerifyResult {
  matched: boolean;
  extractedSwitches: string[];
  source: string;
  sourceUrl: string;
  matchesLocal: boolean;
  confidencePercent: number;
  notes: string;
}

export async function verifySilentSwitchWeb(
  productName: string,
  originalFileName: string,
  localSwitch: string,
): Promise<WebSilentVerifyResult> {
  return invoke<WebSilentVerifyResult>("verify_silent_switch_web_cmd", {
    productName,
    originalFileName,
    localSwitch,
  });
}

export interface SilentTestRunResult {
  outcome: "Success" | "Warning" | "Failed";
  message: string;
  exitCode: number | null;
  ranSeconds: number;
  interactionDetected: boolean;
}

export async function testSilentInstall(
  filePath: string,
  switches: string,
  timeoutSecs = 45,
): Promise<SilentTestRunResult> {
  return invoke<SilentTestRunResult>("test_silent_install_cmd", {
    filePath,
    switches,
    timeoutSecs,
  });
}

export async function fetchOnlineIcon(
  productName: string,
  publisher: string,
  outputPath: string,
): Promise<OnlineIconResult> {
  return invoke<OnlineIconResult>("fetch_online_icon_cmd", {
    productName,
    publisher,
    outputPath,
  });
}

export interface PackageLibraryEntry {
  id: string;
  applicationName: string;
  publisher: string;
  currentVersion: string;
  previousVersions: string[];
  productCode: string;
  upgradeCode: string;
  sourceInstallerPath: string;
  outputPath: string;
  lastBuildDate: string;
  lastBuildStatus: string;
  detectionMethod: string;
  detectionStatus?: string;
  iconPath: string;
  description: string;
  packageProjectPath: string;
  repositoryTag: string;
  installerType: string;
  intuneWinPath: string;
  lastBuildDurationMs: number;
}

export interface PackageLibrary {
  packages: PackageLibraryEntry[];
}

export async function loadPackageLibrary(): Promise<PackageLibrary> {
  return invoke<PackageLibrary>("load_package_library_cmd");
}

export async function savePackageLibraryEntry(
  entry: PackageLibraryEntry,
): Promise<PackageLibrary> {
  return invoke<PackageLibrary>("save_package_library_entry_cmd", { entry });
}

export async function removePackageLibraryEntry(
  id: string,
): Promise<PackageLibrary> {
  return invoke<PackageLibrary>("remove_package_library_entry_cmd", { id });
}

export async function deletePackageFolder(path: string): Promise<void> {
  return invoke("delete_package_folder_cmd", { path });
}

export interface DiscoveredPackage {
  repositoryTag: string;
  vendor: string;
  application: string;
  version: string;
  publisher: string;
  folderPath: string;
  packageRoot: string;
  hasDeployCenterJson: boolean;
  deployCenterJsonPath: string;
  hasPackageForgeJson: boolean;
  packageForgeJsonPath: string;
  installerFiles: string[];
  hasIntuneWin: boolean;
  inLibrary: boolean;
  needsMetadataRepair?: boolean;
}

export interface RepositoryScanSummary {
  validPackages: number;
  inLibrary: number;
  missingDeployCenterJson: number;
  withIntuneWin: number;
  needsMetadataRepair: number;
}

export interface RepositoryScanResult {
  root: string;
  packages: DiscoveredPackage[];
  summary: RepositoryScanSummary;
  message: string;
}

export async function scanRepository(
  root: string,
): Promise<RepositoryScanResult> {
  return invoke<RepositoryScanResult>("scan_repository_cmd", { root });
}

export async function analyzePsadtPackageFolder(
  folder: string,
): Promise<DiscoveredPackage> {
  return invoke<DiscoveredPackage>("analyze_psadt_package_folder_cmd", { folder });
}

export interface AppConfig {
  companyName: string;
  authorName: string;
  defaultRepositoryPath: string;
  defaultOutputPath: string;
  psadtVersionPreference: string;
  intuneWinAppUtilPath: string;
  language: string;
  defaultDetectionMode: string;
  defaultLogRoot: string;
  defaultInstallBehavior: string;
  defaultRestartBehavior: string;
  appearance?: "system" | "light" | "dark" | string;
  accentMode?: "windows" | "psadt" | "custom" | string;
  customAccent?: string;
  accentOnTitleBar?: boolean;
  compactMode?: boolean;
  lastSeenVersion?: string;
  updateChannel?: string;
  setupComplete: boolean;
}

export async function loadAppConfig(): Promise<AppConfig> {
  return invoke<AppConfig>("load_app_config_cmd");
}

export interface WindowsThemeInfo {
  appsUseLightTheme: boolean;
  systemUsesLightTheme: boolean;
  accentColor: string;
  colorPrevalence: boolean;
  available: boolean;
}

export async function getWindowsTheme(): Promise<WindowsThemeInfo> {
  return invoke<WindowsThemeInfo>("get_windows_theme_cmd");
}

export async function saveAppConfig(config: AppConfig): Promise<string> {
  return invoke<string>("save_app_config_cmd", { config });
}

export interface PrerequisiteStatus {
  id: string;
  name: string;
  status: "ready" | "missing" | "outdated" | "updateAvailable";
  detail: string;
  version: string;
  required: boolean;
  fixAvailable: boolean;
  fixLabel: string;
  path: string;
}

export interface PrerequisiteReport {
  items: PrerequisiteStatus[];
  allRequiredReady: boolean;
}

export async function checkPrerequisites(
  intuneUtilPath: string,
): Promise<PrerequisiteReport> {
  return invoke<PrerequisiteReport>("check_prerequisites_cmd", { intuneUtilPath });
}

export async function installPsadtModule(): Promise<PowerShellRunResult> {
  return invoke<PowerShellRunResult>("install_psadt_module_cmd");
}

export async function installPrerequisite(prereqId: string): Promise<ToolDownloadResult> {
  return invoke<ToolDownloadResult>("install_prerequisite_cmd", { prereqId });
}

export interface ToolDownloadResult {
  success: boolean;
  path: string;
  message: string;
}

export async function downloadIntuneWinTool(): Promise<ToolDownloadResult> {
  return invoke<ToolDownloadResult>("download_intunewin_tool_cmd");
}

export interface WingetPackage {
  found: boolean;
  packageIdentifier: string;
  packageName: string;
  publisher: string;
  version: string;
  moniker: string;
  homepage: string;
  license: string;
  releaseNotesUrl: string;
  installerUrl: string;
  installerType: string;
  confidencePercent: number;
  raw: string;
  message: string;
}

export async function wingetLookup(
  name: string,
  publisher: string,
): Promise<WingetPackage> {
  return invoke<WingetPackage>("winget_lookup_cmd", { name, publisher });
}

export interface TemplateDownloadResult {
  success: boolean;
  version: string;
  path: string;
  message: string;
}

export async function downloadLatestPsadtTemplate(): Promise<TemplateDownloadResult> {
  return invoke<TemplateDownloadResult>("download_latest_psadt_template_cmd");
}

export interface UpdateCheckResult {
  success: boolean;
  currentVersion: string;
  latestVersion: string;
  updateAvailable: boolean;
  releaseUrl: string;
  releaseNotes: string;
  message: string;
}

export async function checkPsadtUpdate(
  currentVersion: string,
): Promise<UpdateCheckResult> {
  return invoke<UpdateCheckResult>("check_psadt_update_cmd", { currentVersion });
}

export interface IntuneWinBuildRequest {
  utilPath: string;
  packageFolder: string;
  setupFile: string;
  desiredName: string;
  applicationName: string;
  version: string;
  publisher: string;
  installCommand: string;
  uninstallCommand: string;
  detectionRule: string;
  restartBehavior: string;
  installBehavior: string;
  logPath: string;
  registryKey: string;
}

export interface IntuneWinBuildResult {
  success: boolean;
  intuneWinPath: string;
  outputFolder: string;
  fileSize: number;
  buildTimeMs: number;
  command: string;
  log: string;
  error: string;
  exitCode: number;
  infoFilePath: string;
  recommendation: string;
  verified?: boolean;
  verification?: VerificationCheck[];
}

export interface VerificationCheck {
  label: string;
  passed: boolean;
  detail: string;
}

export async function buildIntuneWin(
  request: IntuneWinBuildRequest,
): Promise<IntuneWinBuildResult> {
  return invoke<IntuneWinBuildResult>("build_intunewin_cmd", { request });
}

export interface ExeMetadata {
  fileName: string;
  filePath: string;
  productName: string;
  productVersion: string;
  companyName: string;
  fileDescription: string;
  originalFileName: string;
}

export async function readExeMetadata(filePath: string): Promise<ExeMetadata> {
  return invoke<ExeMetadata>("read_exe_metadata_cmd", { filePath });
}



export interface BuildPipelineRequest {

  packageJson: string;

  invokeAppDeployScript: string;

  configPsd1Content?: string;

  detectionScript?: string;

  outputFolder: string;

  deploymentName: string;

  sourceFilePaths: string[];

  brandingAssets: BrandingAssetCopy[];

  portalIconPath?: string;

  portalIconFileName?: string;

  applicationName: string;

  applicationVersion: string;

  detectionType: string;

  clientLogPath: string;

  packageDocumentation?: string;
  buildIntuneWin: boolean;
  intuneWinAppUtilPath?: string;
  readmeContent?: string;
  registryDetectionScript?: string;
  sccmDetectionScript?: string;
  companyPortalDescription?: string;
  dossierHtml?: string;
  intuneInfo?: string;
}



export interface BuildPipelineResult {

  deploymentPath: string;
  projectRootPath?: string;
  packageBuildPath?: string;
  packageFolder?: string;
  intuneFolder?: string;
  intuneWinOutputPath?: string;
  intuneWinFilePath?: string;
  detectionScriptPath?: string;
  invokeAppDeployToolkitPath?: string;
  readmePath?: string;
  documentationPath?: string;
  dossierPath?: string;
  intuneInstallInfoPath?: string;
  readmeIntunePath?: string;
  intuneInstallCommandFilePath?: string;
  intuneUninstallCommandFilePath?: string;

  clientLogPath: string;

  packageName: string;

  version: string;

  buildTimeMs: number;

  detectionType: string;

  psadtVersion: string;

  log: string;

}



export async function runBuildPipeline(

  request: BuildPipelineRequest,

): Promise<BuildPipelineResult> {

  return invoke<BuildPipelineResult>("run_build_pipeline_cmd", { request });

}



export async function cancelBuild(): Promise<void> {

  return invoke("cancel_build_cmd");

}



export async function resetBuildCancel(): Promise<void> {

  return invoke("reset_build_cancel_cmd");

}


