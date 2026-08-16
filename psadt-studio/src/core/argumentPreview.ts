import type { PsadtStudioPackage } from "../types/package";
import {
  resolveVariables,
  resolveVariablesMasked,
  type PackageVariable,
} from "../types/variables";

function primaryInstaller(pkg: PsadtStudioPackage): {
  fileName: string;
  isMsi: boolean;
} {
  const src = pkg.sourceFiles[0];
  const fileName = src?.fileName || pkg.msiMetadata?.fileName || "installer";
  const isMsi =
    pkg.packageMode === "msi" ||
    src?.kind === "msi" ||
    fileName.toLowerCase().endsWith(".msi");
  return { fileName, isMsi };
}

function joinParts(parts: (string | undefined)[]): string {
  return parts
    .map((p) => (p ?? "").trim())
    .filter(Boolean)
    .join(" ");
}

function buildInstall(pkg: PsadtStudioPackage): string {
  const { fileName, isMsi } = primaryInstaller(pkg);
  const a = pkg.arguments.install;
  if (isMsi) {
    const transforms = a.transforms.trim()
      ? `TRANSFORMS="${a.transforms.trim()}"`
      : "";
    const reboot = a.suppressReboot ? "/norestart" : "";
    return joinParts([
      "msiexec",
      "/i",
      `"${fileName}"`,
      a.msiArguments,
      reboot,
      transforms,
      a.customProperties,
      a.logArguments,
    ]);
  }
  const reboot = a.suppressReboot ? "/norestart" : "";
  return joinParts([`"${fileName}"`, a.exeSilentArguments, reboot, a.customProperties]);
}

function buildUninstall(pkg: PsadtStudioPackage): string {
  const { isMsi } = primaryInstaller(pkg);
  const u = pkg.arguments.uninstall;
  if (u.customUninstallString.trim()) {
    return u.customUninstallString.trim();
  }
  if (isMsi) {
    const code = u.productCode.trim() || pkg.msiMetadata?.productCode || "{ProductCode}";
    const reboot = pkg.arguments.install.suppressReboot ? "/norestart" : "";
    return joinParts(["msiexec", "/x", code, u.msiArguments, reboot]);
  }
  const { fileName } = primaryInstaller(pkg);
  return joinParts([`"${fileName}"`, u.exeUninstallArguments]);
}

function buildRepair(pkg: PsadtStudioPackage): string {
  const r = pkg.arguments.repair;
  if (!r.enabled) return "";
  if (r.command.trim()) return joinParts([r.command, r.arguments]);
  const { isMsi } = primaryInstaller(pkg);
  if (isMsi) {
    const code = pkg.arguments.uninstall.productCode.trim() || pkg.msiMetadata?.productCode || "{ProductCode}";
    return joinParts(["msiexec", "/f", code, r.arguments]);
  }
  return joinParts([buildInstall(pkg), r.arguments]);
}

export interface ResolvedCommands {
  install: string;
  installMasked: string;
  uninstall: string;
  uninstallMasked: string;
  repair: string;
  repairMasked: string;
}

export function resolvedCommands(pkg: PsadtStudioPackage): ResolvedCommands {
  const vars: PackageVariable[] = pkg.variables ?? [];
  const install = buildInstall(pkg);
  const uninstall = buildUninstall(pkg);
  const repair = buildRepair(pkg);
  return {
    install: resolveVariables(install, vars),
    installMasked: resolveVariablesMasked(install, vars),
    uninstall: resolveVariables(uninstall, vars),
    uninstallMasked: resolveVariablesMasked(uninstall, vars),
    repair: resolveVariables(repair, vars),
    repairMasked: resolveVariablesMasked(repair, vars),
  };
}
