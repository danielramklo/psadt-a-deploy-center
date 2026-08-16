import type { PsadtStudioPackage } from "../types/package";
import { analyzePackage, type InstallerAnalysisReport } from "./installerAnalysis";
import { applyExeImport, applyMsiImport, type MsiMetadataInput } from "./msiImport";
import { createEmptyPackage } from "./packageFactory";
import { readExeMetadata, readMsiMetadata } from "../services/tauriClient";
import {
  applySilentVerificationToPackage,
  verifySilentSwitchForExe,
} from "./silentSwitch/verificationEngine";

export interface InstallerImportPreview {
  pkg: PsadtStudioPackage;
  report: InstallerAnalysisReport;
  sourcePath: string;
  fileName: string;
}

export function isSupportedInstallerPath(path: string): boolean {
  const lower = path.toLowerCase();
  return lower.endsWith(".msi") || lower.endsWith(".msp") || lower.endsWith(".exe");
}

/**
 * Imports MSI/EXE into a fresh package and returns analysis without mutating app state.
 */
export async function previewInstallerImport(
  path: string,
  companyName: string,
): Promise<InstallerImportPreview> {
  if (!isSupportedInstallerPath(path)) {
    throw new Error("Endast MSI, MSP eller EXE stöds.");
  }

  const fileName = path.split(/[/\\]/).pop() ?? path;
  let pkg = createEmptyPackage();

  const lower = path.toLowerCase();
  if (lower.endsWith(".msi") || lower.endsWith(".msp")) {
    const meta = await readMsiMetadata(path);
    pkg = applyMsiImport(pkg, meta as MsiMetadataInput, companyName);
  } else {
    let exeMeta = null;
    try {
      exeMeta = await readExeMetadata(path);
      pkg = applyExeImport(pkg, path, fileName, companyName);
      pkg = {
        ...pkg,
        metadata: {
          ...pkg.metadata,
          applicationName: exeMeta.productName || fileName.replace(/\.exe$/i, ""),
          version: exeMeta.productVersion || "1.0.0",
          publisher: exeMeta.companyName || "",
          description: exeMeta.fileDescription || pkg.metadata.description,
        },
      };
    } catch {
      pkg = applyExeImport(pkg, path, fileName, companyName);
    }
    const verification = await verifySilentSwitchForExe({
      filePath: path,
      fileName,
      productName: pkg.metadata.applicationName,
      publisher: pkg.metadata.publisher,
      originalFileName: exeMeta?.originalFileName ?? fileName,
      exeMetadata: exeMeta,
    });
    pkg = applySilentVerificationToPackage(pkg, verification);
  }

  const report = analyzePackage(pkg, companyName);
  return { pkg, report, sourcePath: path, fileName };
}
