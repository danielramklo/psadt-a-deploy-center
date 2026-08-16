import type { PsadtStudioPackage } from "../types/package";
import type { PackageLibraryEntry } from "../services/tauriClient";

export type DetectionMode = "exact" | "minimum" | "installOnly" | "other";

export interface DetectionDisplay {
  method: string;
  status: string;
  mode: DetectionMode;
  versionAware: boolean;
}

function enabledRules(
  pkg: Pick<PsadtStudioPackage, "detectionRules">,
) {
  return pkg.detectionRules.filter((rule) => rule.enabled);
}

export function resolveDetectionDisplay(
  pkg: Pick<PsadtStudioPackage, "detectionRules" | "metadata" | "packageMode" | "msiMetadata">,
): DetectionDisplay {
  const version = pkg.metadata.version.trim();
  const installRule = enabledRules(pkg).find(
    (rule) => rule.type === "registryValueEquals" && rule.name === "InstallStatus",
  );
  const versionRule = enabledRules(pkg).find(
    (rule) => rule.type === "registryValueEquals" && rule.name === "Version",
  );
  const fileVersionRule = enabledRules(pkg).find((rule) => rule.type === "fileVersion");
  const msiRule = enabledRules(pkg).find((rule) => rule.type === "msiProductCode");

  if (msiRule && msiRule.type === "msiProductCode") {
    return {
      method: "MSI Product Code",
      status: `ProductCode = ${msiRule.productCode || "Not set"}`,
      mode: "other",
      versionAware: Boolean(msiRule.productCode?.trim()),
    };
  }

  if (fileVersionRule && fileVersionRule.type === "fileVersion") {
    const op =
      fileVersionRule.operator === "equal"
        ? "Exact Version"
        : "Minimum Version";
    return {
      method: `File Version + ${op}`,
      status:
        fileVersionRule.operator === "equal"
          ? `Version = ${fileVersionRule.version || version || "Not set"}`
          : `Version >= ${fileVersionRule.version || version || "Not set"}`,
      mode: fileVersionRule.operator === "equal" ? "exact" : "minimum",
      versionAware: Boolean(fileVersionRule.version?.trim() || version),
    };
  }

  if (installRule && installRule.type === "registryValueEquals") {
    if (versionRule && versionRule.type === "registryValueEquals") {
      return {
        method: "Registry Tracking + Exact Version",
        status: `InstallStatus = Installed, Version = ${versionRule.expectedValue || version || "Not set"}`,
        mode: "exact",
        versionAware: Boolean(versionRule.expectedValue?.trim() || version),
      };
    }
    return {
      method: "Registry Tracking + Install Status",
      status: `InstallStatus = ${installRule.expectedValue || "Installed"}`,
      mode: "installOnly",
      versionAware: false,
    };
  }

  const custom = enabledRules(pkg).find((rule) => rule.type === "customScript");
  if (custom) {
    return {
      method: "Custom Detection Script",
      status: "Script-based detection",
      mode: "other",
      versionAware: false,
    };
  }

  return {
    method: "Not configured",
    status: "No enabled detection rules",
    mode: "other",
    versionAware: false,
  };
}

/** Short label used in library rows and build output. */
export function detectionTypeLabel(pkg: PsadtStudioPackage): string {
  return resolveDetectionDisplay(pkg).method;
}

/** Human-readable detection status for library display. */
export function detectionStatusLabel(pkg: PsadtStudioPackage): string {
  return resolveDetectionDisplay(pkg).status;
}

export function detectionDisplayFromLibraryEntry(entry: PackageLibraryEntry): DetectionDisplay {
  const method = entry.detectionMethod?.trim() || "Not configured";
  const status = entry.detectionStatus?.trim() || method;
  const versionAware =
    /exact version|minimum version|version >=|version =/i.test(`${method} ${status}`) ||
    /productcode/i.test(method);
  const mode: DetectionMode = /minimum version|version >=/i.test(`${method} ${status}`)
    ? "minimum"
    : /exact version|version =/i.test(`${method} ${status}`)
      ? "exact"
      : /installstatus/i.test(status) && !versionAware
        ? "installOnly"
        : "other";
  return { method, status, mode, versionAware };
}
