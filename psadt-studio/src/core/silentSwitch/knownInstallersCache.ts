import knownRaw from "../../data/knownInstallers.json";
import type { InstallerFramework, VerificationLevel } from "./types";

export interface KnownInstallerEntry {
  installerType: InstallerFramework;
  silentSwitch: string;
  confidence: VerificationLevel;
  source: string;
  sourceUrl?: string;
}

const known = knownRaw as Record<string, KnownInstallerEntry>;

function cacheKeys(fileName: string, productName: string, originalFileName: string): string[] {
  const base = fileName.replace(/\.exe$/i, "");
  const keys = [
    base,
    base.replace(/[-_\s]/g, ""),
    productName.trim(),
    originalFileName.replace(/\.exe$/i, ""),
  ].filter(Boolean);
  return [...new Set(keys.map((k) => k.toLowerCase()))];
}

export function lookupKnownInstaller(
  fileName: string,
  productName: string,
  originalFileName: string,
): (KnownInstallerEntry & { cacheKey: string }) | null {
  for (const key of cacheKeys(fileName, productName, originalFileName)) {
    for (const [cacheKey, entry] of Object.entries(known)) {
      if (
        cacheKey.toLowerCase() === key ||
        key.includes(cacheKey.toLowerCase()) ||
        cacheKey.toLowerCase().includes(key)
      ) {
        return { ...entry, cacheKey };
      }
    }
  }
  return null;
}
