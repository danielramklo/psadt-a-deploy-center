import type { PackageAction } from "../types/actions";
import type { PsadtStudioPackage } from "../types/package";

export type ValidationSeverity = "error" | "warning" | "info";

export interface ValidationIssue {
  id: string;
  severity: ValidationSeverity;
  message: string;
  field?: string;
}

const REGISTRY_ROOT = /^(HKLM|HKCU|HKEY_LOCAL_MACHINE|HKEY_CURRENT_USER):\\/i;

export function validateRegistryPath(path: string): boolean {
  if (!path.trim()) return false;
  return REGISTRY_ROOT.test(path.trim());
}

export function validatePackage(
  pkg: PsadtStudioPackage,
  settings: { psadtModulePath: string; intuneWinAppUtilPath: string },
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!pkg.metadata.applicationName.trim()) {
    issues.push({
      id: "meta-name",
      severity: "error",
      message: "Application name is required.",
      field: "applicationName",
    });
  }

  if (!pkg.metadata.outputFolder.trim()) {
    issues.push({
      id: "meta-output",
      severity: "error",
      message: "Output folder is required before export.",
      field: "outputFolder",
    });
  }

  if (!settings.psadtModulePath.trim()) {
    issues.push({
      id: "psadt-missing",
      severity: "warning",
      message:
        "PSADT module path is not configured. New-ADTTemplate requires Import-Module PSAppDeployToolkit.",
      field: "psadtModulePath",
    });
  }

  if (!pkg.detectionRules.some((r) => r.enabled)) {
    issues.push({
      id: "detection-missing",
      severity: "warning",
      message: "No detection rules are defined (recommended for Intune).",
    });
  }

  validateActions(pkg.installActions, "install", pkg.sourceFiles, issues);
  validateActions(pkg.uninstallActions, "uninstall", pkg.sourceFiles, issues);

  if (
    pkg.uninstallActions.filter((a) => a.enabled).length === 0 &&
    pkg.installActions.some((a) => a.enabled && a.type === "installMsi")
  ) {
    issues.push({
      id: "uninstall-missing",
      severity: "warning",
      message:
        "No uninstall actions defined. Consider adding MSI uninstall or remove steps.",
    });
  }

  if (settings.intuneWinAppUtilPath.trim() && !settings.intuneWinAppUtilPath.toLowerCase().endsWith(".exe")) {
    issues.push({
      id: "intune-path",
      severity: "warning",
      message: "IntuneWinAppUtil path does not look like an .exe file.",
    });
  }

  return issues;
}

function validateActions(
  actions: PackageAction[],
  phase: string,
  sourceFiles: { fileName: string; path: string }[],
  issues: ValidationIssue[],
): void {
  const fileNames = new Set(sourceFiles.map((f) => f.fileName.toLowerCase()));

  for (const action of actions) {
    if (!action.enabled) continue;
    const prefix = `${phase}-${action.id}`;

    switch (action.type) {
      case "installMsi":
        if (!action.fileName.trim()) {
          issues.push({
            id: `${prefix}-msi-file`,
            severity: "error",
            message: `[${action.label}] MSI file name is required.`,
          });
        } else if (!fileNames.has(action.fileName.toLowerCase())) {
          issues.push({
            id: `${prefix}-msi-missing`,
            severity: "warning",
            message: `[${action.label}] MSI file is not in source files list.`,
          });
        }
        if (!action.productCode.trim()) {
          issues.push({
            id: `${prefix}-msi-product`,
            severity: "warning",
            message: `[${action.label}] MSI product code is missing.`,
          });
        }
        break;
      case "installExe":
        if (!action.fileName.trim()) {
          issues.push({
            id: `${prefix}-exe-file`,
            severity: "error",
            message: `[${action.label}] EXE file name is required.`,
          });
        }
        if (!action.silentArguments.trim()) {
          issues.push({
            id: `${prefix}-exe-silent`,
            severity: "warning",
            message: `[${action.label}] EXE silent switches are empty.`,
          });
        }
        break;
      case "setRegistry":
      case "removeRegistry":
        if (!validateRegistryPath(action.key)) {
          issues.push({
            id: `${prefix}-reg-path`,
            severity: "error",
            message: `[${action.label}] Registry path is invalid. Use HKLM:\\ or HKCU:\\ prefix.`,
          });
        }
        break;
      case "copyFile":
        if (
          action.sourceFileName &&
          !fileNames.has(action.sourceFileName.toLowerCase())
        ) {
          issues.push({
            id: `${prefix}-copy-missing`,
            severity: "warning",
            message: `[${action.label}] Source file not found in imported files.`,
          });
        }
        break;
      default:
        break;
    }
  }
}
