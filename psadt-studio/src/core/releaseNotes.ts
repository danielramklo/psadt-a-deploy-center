import type { PsadtStudioPackage } from "../types/package";
import { APP_VERSION } from "../version";

export interface PackageReleaseNote {
  id: string;
  packageVersion: string;
  appVersion: string;
  buildDate: string;
  summary: string;
  changes: string[];
  installerChanged: boolean;
  detectionChanged: boolean;
  argumentsChanged: boolean;
  productCodeChanged: boolean;
  intuneWinRebuilt: boolean;
}

function installerFileName(pkg: PsadtStudioPackage): string {
  return (
    pkg.msiMetadata?.fileName ||
    pkg.sourceFiles[0]?.fileName ||
    pkg.sourceFiles[0]?.path?.split(/[\\/]/).pop() ||
    ""
  );
}

function detectionSignature(pkg: PsadtStudioPackage): string {
  return pkg.detectionRules
    .filter((r) => r.enabled)
    .map((r) => `${r.type}:${JSON.stringify((r as unknown as Record<string, unknown>) ?? {})}`)
    .join("|");
}

function argumentsSignature(pkg: PsadtStudioPackage): string {
  return JSON.stringify(pkg.arguments ?? {});
}

/**
 * Build a release note by comparing the previous package snapshot with the
 * current package. `prev` is null for the very first build.
 */
export function generateReleaseNote(
  current: PsadtStudioPackage,
  prev: PsadtStudioPackage | null,
  intuneWinRebuilt: boolean,
): PackageReleaseNote {
  const appName = current.metadata.applicationName || "Application";
  const newVersion = current.metadata.version || "?";
  const changes: string[] = [];

  let installerChanged = false;
  let detectionChanged = false;
  let argumentsChanged = false;
  let productCodeChanged = false;

  if (!prev) {
    changes.push(`Initial package for ${appName} ${newVersion}.`);
  } else {
    const oldVersion = prev.metadata.version || "?";
    if (oldVersion !== newVersion) {
      changes.push(`Updated ${appName} from ${oldVersion} to ${newVersion}.`);
    }

    if (installerFileName(prev) !== installerFileName(current)) {
      installerChanged = true;
      changes.push(`Installer file changed to ${installerFileName(current) || "new installer"}.`);
    }

    const oldPc = prev.msiMetadata?.productCode || "";
    const newPc = current.msiMetadata?.productCode || "";
    if (oldPc !== newPc && (oldPc || newPc)) {
      productCodeChanged = true;
      changes.push(`Updated MSI ProductCode${newPc ? ` to ${newPc}` : ""}.`);
    }

    if (detectionSignature(prev) !== detectionSignature(current)) {
      detectionChanged = true;
      changes.push(`Detection updated${newVersion ? ` to version ${newVersion}` : ""}.`);
    }

    if (argumentsSignature(prev) !== argumentsSignature(current)) {
      argumentsChanged = true;
      changes.push("Install/uninstall arguments changed.");
    }
  }

  if (intuneWinRebuilt) {
    changes.push("Rebuilt IntuneWin package.");
  }

  if (changes.length === 0) {
    changes.push(`Rebuilt ${appName} ${newVersion}.`);
  }

  return {
    id: crypto.randomUUID(),
    packageVersion: newVersion,
    appVersion: APP_VERSION,
    buildDate: new Date().toISOString(),
    summary: changes[0],
    changes,
    installerChanged,
    detectionChanged,
    argumentsChanged,
    productCodeChanged,
    intuneWinRebuilt,
  };
}

/** Render the package release history as a CHANGELOG-PACKAGE.md document. */
export function renderPackageChangelogMarkdown(
  pkg: PsadtStudioPackage,
  notes: PackageReleaseNote[],
): string {
  const appName = pkg.metadata.applicationName || "Package";
  const lines: string[] = [`# ${appName} — Package Changelog`, ""];

  if (notes.length === 0) {
    lines.push("_No release notes recorded yet._", "");
    return lines.join("\n");
  }

  // Most recent first.
  for (const note of [...notes].reverse()) {
    const date = note.buildDate.slice(0, 10);
    lines.push(`## ${note.packageVersion} — ${date}`, "");
    lines.push(`Built with PSADT - A Deploy Center ${note.appVersion}.`, "");
    for (const change of note.changes) {
      lines.push(`- ${change}`);
    }
    lines.push("");
  }

  return lines.join("\n");
}

export const PACKAGE_CHANGELOG_FILENAME = "CHANGELOG-PACKAGE.md";
