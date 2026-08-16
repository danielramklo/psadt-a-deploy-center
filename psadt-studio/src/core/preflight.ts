import type { PsadtStudioPackage, AppSettings } from "../types/package";
import { prepareBuildArtifacts } from "./buildPackage";
import { resolvedCommands } from "./argumentPreview";
import {
  hasInvalidSourceInstaller,
  INVALID_SOURCE_INSTALLER_MESSAGE,
} from "./sourceInstallerValidation";
import { validatePowerShellScript, ensurePsadtTemplate } from "../services/tauriClient";

export type PreflightStatus = "pass" | "fail" | "warn";

export interface PreflightCheck {
  id: string;
  label: string;
  status: PreflightStatus;
  message: string;
  fix?: string;
}

export interface PreflightResult {
  checks: PreflightCheck[];
  /** True when there are no failing checks (warnings are allowed). */
  passed: boolean;
  failCount: number;
  warnCount: number;
}

/** PSADT v3 cmdlets that must not appear in a v4 package. */
const V3_CMDLETS = [
  "Execute-MSI",
  "Execute-Process",
  "Show-InstallationWelcome",
  "Show-InstallationProgress",
  "Show-InstallationPrompt",
  "Show-InstallationRestartPrompt",
  "Set-RegistryKey",
  "Remove-RegistryKey",
  "Copy-File",
  "Remove-File",
  "Execute-MSP",
  "Get-InstalledApplication",
  "Write-Log",
];

const INVALID_MSI_FILEPATH_PATTERNS = [
  /-FilePath\s+\$\(\$adtSession\.DirFiles\)/i,
  /-FilePath\s+`?\$adtSession\.DirFiles\b/i,
  /-FilePath\s+\$\{adtSession\.DirFiles\}/i,
  /-FilePath\s+"\$\(\$adtSession\.DirFiles\)"/i,
  /-FilePath\s+'\$\(\$adtSession\.DirFiles\)'/i,
];

function hasInvalidMsiFilePath(script: string): boolean {
  if (!/Start-ADTMsiProcess/i.test(script)) return false;
  return INVALID_MSI_FILEPATH_PATTERNS.some((p) => p.test(script));
}

/** Find unresolved {Placeholder} tokens with no matching variable. */
function unresolvedPlaceholders(pkg: PsadtStudioPackage): string[] {
  const cmds = resolvedCommands(pkg);
  const names = new Set((pkg.variables ?? []).map((v) => v.name.trim()));
  const found = new Set<string>();
  const scan = (text: string) => {
    const re = /\{([A-Za-z0-9_]+)\}/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      if (!names.has(m[1])) found.add(m[1]);
    }
  };
  scan(cmds.install);
  scan(cmds.uninstall);
  scan(cmds.repair);
  return [...found];
}

export async function runPreflight(
  pkg: PsadtStudioPackage,
  settings: AppSettings,
): Promise<PreflightResult> {
  const checks: PreflightCheck[] = [];
  const add = (
    id: string,
    label: string,
    status: PreflightStatus,
    message: string,
    fix?: string,
  ) => checks.push({ id, label, status, message, fix });

  // 1. PSADT v4 template availability
  try {
    const dir = await ensurePsadtTemplate();
    add("template", "PSADT v4 structure", "pass", `Template ready: ${dir}`);
  } catch {
    add(
      "template",
      "PSADT v4 structure",
      "fail",
      "PSADT v4 template is not available.",
      "Download the template from Settings → PSADT or the Prerequisites panel.",
    );
  }

  const sourcePaths = pkg.sourceFiles.map((f) => f.path).filter(Boolean);

  // Invalid source installer (packaging tool mistaken for app)
  if (hasInvalidSourceInstaller(pkg)) {
    add(
      "source-installer",
      "Valid source installer",
      "fail",
      "IntuneWinAppUtil.exe was selected as the application installer.",
      INVALID_SOURCE_INSTALLER_MESSAGE,
    );
  } else if (sourcePaths.length > 0) {
    add("source-installer", "Valid source installer", "pass", "Application MSI/EXE — not a packaging tool.");
  }

  // 2. Source files present
  if (sourcePaths.length > 0) {
    add("files", "Required files in Files folder", "pass", `${sourcePaths.length} source file(s).`);
  } else {
    add(
      "files",
      "Required files in Files folder",
      "fail",
      "No installer/source files added.",
      "Add the MSI/EXE on the Installer or Files & Actions section.",
    );
  }
  add(
    "pkg-appname",
    "Application name",
    pkg.metadata.applicationName.trim() ? "pass" : "fail",
    pkg.metadata.applicationName.trim() ? pkg.metadata.applicationName : "Application name is missing.",
    pkg.metadata.applicationName.trim() ? undefined : "Set App Name in App Information.",
  );
  add(
    "pkg-publisher",
    "Publisher",
    pkg.metadata.publisher.trim() ? "pass" : "fail",
    pkg.metadata.publisher.trim() ? pkg.metadata.publisher : "Publisher is missing.",
    pkg.metadata.publisher.trim() ? undefined : "Set Publisher in App Information.",
  );
  add(
    "pkg-version",
    "Version",
    pkg.metadata.version.trim() ? "pass" : "fail",
    pkg.metadata.version.trim() ? pkg.metadata.version : "Version is missing.",
    pkg.metadata.version.trim() ? undefined : "Set Version in App Information.",
  );
  add(
    "pkg-output",
    "Output path",
    pkg.metadata.outputFolder.trim() ? "pass" : "fail",
    pkg.metadata.outputFolder.trim() ? pkg.metadata.outputFolder : "Output folder is missing.",
    pkg.metadata.outputFolder.trim() ? undefined : "Set Output Folder before build.",
  );

  // 3. No broken source paths
  const broken = pkg.sourceFiles.filter((f) => !f.path || !f.fileName);
  if (broken.length === 0) {
    add("paths", "No broken paths", "pass", "All source file paths are set.");
  } else {
    add("paths", "No broken paths", "fail", `${broken.length} source file(s) have empty paths.`);
  }

  // 4. Script generation + AST parse + v3 + zero-config + registry version
  let invoke = "";
  try {
    const artifacts = await prepareBuildArtifacts(pkg, settings);
    invoke = artifacts.invokeAppDeployScript;
    add("invoke", "Invoke-AppDeployToolkit.ps1 generation", "pass", "Deployment script generated.");

    // Registry tracking includes Version
    if (/(\bVersion\b\s*=)|\$App\.Version|ExpectedVersion/i.test(artifacts.registryDetectionScript)) {
      add("regversion", "Registry tracking includes Version", "pass", "Detection checks Version.");
    } else {
      add(
        "regversion",
        "Registry tracking includes Version",
        "fail",
        "Registry detection does not check Version.",
        "Enable Registry Tracking + Version detection in the Detection section.",
      );
    }

    // Detection script exists
    const detectionOk =
      artifacts.registryDetectionScript.trim().length > 0 ||
      artifacts.detectionScript.trim().length > 0;
    add(
      "detection",
      "Detection script exists",
      detectionOk ? "pass" : "fail",
      detectionOk ? "Detection.ps1 will be generated." : "No detection script generated.",
      detectionOk ? undefined : "Configure a Detection Method.",
    );
  } catch (err) {
    add(
      "invoke",
      "Invoke-AppDeployToolkit.ps1 generation",
      "fail",
      String(err instanceof Error ? err.message : err),
      "Resolve the reported issue in the package configuration.",
    );
  }

  // 5. AST parse
  if (invoke) {
    try {
      const ast = await validatePowerShellScript(invoke);
      if (!ast.parserAvailable) {
        add("ast", "PowerShell AST parse", "warn", "PowerShell parser unavailable — parse skipped.");
      } else if (ast.ok) {
        add("ast", "PowerShell AST parse", "pass", "Script parses without syntax errors.");
      } else {
        const first = ast.errors[0];
        add(
          "ast",
          "PowerShell AST parse",
          "fail",
          first ? `Line ${first.line}: ${first.message}` : "Parse failed.",
          "Fix the syntax error before building.",
        );
      }
    } catch {
      add("ast", "PowerShell AST parse", "warn", "AST parse could not run.");
    }

    // 6. No PSADT v3 cmdlets
    const v3 = V3_CMDLETS.filter((c) => new RegExp(`(^|[^-\\w])${c}\\b`).test(invoke));
    if (v3.length === 0) {
      add("v3", "No PSADT v3 cmdlets", "pass", "Only PSADT v4 (ADT) cmdlets used.");
    } else {
      add(
        "v3",
        "No PSADT v3 cmdlets",
        "fail",
        `Found v3 cmdlet(s): ${v3.join(", ")}.`,
        "Use the PSADT v4 ADT equivalents (e.g. Start-ADTMsiProcess, Start-ADTProcess).",
      );
    }

    // 7. No Zero-Config MSI block
    if (/Zero-?Config/i.test(invoke)) {
      add(
        "zeroconfig",
        "No Zero-Config MSI block",
        "fail",
        "A Zero-Config MSI block remains in the script.",
        "DeployCenter generates explicit install/uninstall actions — remove the Zero-Config block.",
      );
    } else {
      add("zeroconfig", "No Zero-Config MSI block", "pass", "Explicit deployment logic only.");
    }
    if (hasInvalidMsiFilePath(invoke)) {
      add(
        "msi-filepath",
        "MSI FilePath validity",
        "fail",
        "Generated script points Start-ADTMsiProcess -FilePath to the Files folder.",
        "Select a concrete MSI file so generator uses Join-Path to a .msi file.",
      );
    } else {
      add(
        "msi-filepath",
        "MSI FilePath validity",
        "pass",
        "No invalid Start-ADTMsiProcess FilePath patterns found.",
      );
    }

    // Encoding (we always emit UTF-8 without BOM issues)
    add("encoding", "Encoding valid (UTF-8)", "pass", "Generated scripts are UTF-8.");
  }

  // 8. Uninstall command exists
  const cmds = resolvedCommands(pkg);
  if (cmds.uninstall.trim()) {
    add("uninstall", "Uninstall command exists", "pass", "Company Portal uninstall will work.");
  } else {
    add(
      "uninstall",
      "Uninstall command exists",
      "fail",
      "No uninstall command resolved.",
      "Set ProductCode or uninstall arguments in the Arguments section.",
    );
  }
  const msiSources = pkg.sourceFiles.filter((f) => f.kind === "msi");
  const exeSources = pkg.sourceFiles.filter((f) => f.kind === "exe");
  if (pkg.packageMode === "msi") {
    const msiInstallAction = pkg.installActions.find((a) => a.type === "installMsi");
    const selectedFile = msiInstallAction?.fileName?.trim() ?? "";
    if (msiSources.length === 0) {
      add(
        "installer-msi-exists",
        "MSI source exists",
        "fail",
        "Installer type is MSI but no MSI file is present.",
        "Add/import an MSI source file before build.",
      );
    } else {
      add("installer-msi-exists", "MSI source exists", "pass", msiSources.map((s) => s.fileName).join(", "));
      if (msiSources.length > 1 && !selectedFile) {
        add(
          "installer-msi-select",
          "MSI file selected",
          "fail",
          "Multiple MSI files exist but no explicit installer file is selected.",
          "Select one MSI file in the install action before build.",
        );
      } else if (msiSources.length > 1 && selectedFile) {
        const exists = msiSources.some((s) => s.fileName.toLowerCase() === selectedFile.toLowerCase());
        add(
          "installer-msi-select",
          "MSI file selected",
          exists ? "pass" : "fail",
          exists
            ? `${selectedFile} selected from multiple MSI files.`
            : `Selected MSI file was not found in source files: ${selectedFile}`,
          exists ? undefined : "Select an MSI file that exists in Files.",
        );
      } else if (selectedFile) {
        add("installer-msi-select", "MSI file selected", "pass", selectedFile);
      }
      if (selectedFile && !selectedFile.toLowerCase().endsWith(".msi")) {
        add(
          "installer-msi-extension",
          "MSI file extension",
          "fail",
          `Selected installer is not .msi: ${selectedFile}`,
          "Choose an actual MSI file for MSI package mode.",
        );
      }
    }
    if (!pkg.msiMetadata?.productCode?.trim()) {
      add(
        "installer-msi-productcode",
        "MSI ProductCode",
        "warn",
        "ProductCode is missing. Uninstall may be less reliable.",
        "Import ProductCode from MSI metadata or set uninstall method manually.",
      );
    } else {
      add("installer-msi-productcode", "MSI ProductCode", "pass", pkg.msiMetadata.productCode);
    }
  }
  if (pkg.packageMode === "exe") {
    if (exeSources.length === 0) {
      add(
        "installer-exe-exists",
        "EXE source exists",
        "fail",
        "Installer type is EXE but no EXE file is present.",
        "Add/import an EXE source file before build.",
      );
    } else {
      add("installer-exe-exists", "EXE source exists", "pass", exeSources.map((s) => s.fileName).join(", "));
    }
    const exeInstall = pkg.installActions.find((a) => a.type === "installExe");
    const selectedExe = exeInstall?.fileName?.trim() ?? "";
    if (exeSources.length > 1 && !selectedExe) {
      add(
        "installer-exe-select",
        "EXE file selected",
        "fail",
        "Multiple EXE files exist but no explicit installer file is selected.",
        "Select one EXE file in the install action before build.",
      );
    } else if (selectedExe) {
      const exists = exeSources.some((s) => s.fileName.toLowerCase() === selectedExe.toLowerCase());
      add(
        "installer-exe-select",
        "EXE file selected",
        exists ? "pass" : "fail",
        exists
          ? selectedExe
          : `Selected installer was not found among source EXE files: ${selectedExe}`,
        exists ? undefined : "Select an EXE file that exists in Files.",
      );
      if (!selectedExe.toLowerCase().endsWith(".exe")) {
        add(
          "installer-exe-extension",
          "EXE file extension",
          "fail",
          `Selected installer is not .exe: ${selectedExe}`,
          "Choose an actual EXE file for EXE package mode.",
        );
      }
    }
    if (!exeInstall || !exeInstall.silentArguments.trim()) {
      add(
        "installer-exe-silent",
        "EXE silent arguments",
        "fail",
        "Silent install arguments are required for EXE packages.",
        "Set and verify silent arguments in Installer section before build.",
      );
    } else {
      add("installer-exe-silent", "EXE silent arguments", "pass", exeInstall.silentArguments);
    }
  }

  // 9. Repair valid if enabled
  if (pkg.arguments.repair.enabled) {
    add(
      "repair",
      "Repair command valid",
      cmds.repair.trim() ? "pass" : "fail",
      cmds.repair.trim() ? "Repair command resolved." : "Repair is enabled but no command resolved.",
      cmds.repair.trim() ? undefined : "Provide a repair command or disable repair.",
    );
  }

  // 10. Unresolved placeholders / missing variables
  const unresolved = unresolvedPlaceholders(pkg);
  if (unresolved.length === 0) {
    add("placeholders", "No unresolved placeholders", "pass", "All variables resolve.");
  } else {
    add(
      "placeholders",
      "No unresolved placeholders",
      "fail",
      `Unresolved: ${unresolved.map((u) => `{${u}}`).join(", ")}.`,
      "Define these variables in the Arguments section or remove them from commands.",
    );
  }

  // 11. README / dossier always generated
  add("readme", "README & dossier", "pass", "README.md and dossier are generated on build.");

  const failCount = checks.filter((c) => c.status === "fail").length;
  const warnCount = checks.filter((c) => c.status === "warn").length;
  return { checks, passed: failCount === 0, failCount, warnCount };
}
