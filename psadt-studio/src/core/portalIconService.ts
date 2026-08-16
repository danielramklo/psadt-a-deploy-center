import type { PsadtStudioPackage } from "../types/package";
import type { PortalIcon } from "../types/portalIcon";
import type { IconSuggestion } from "../services/tauriClient";

export interface PortalIconSuggestResult {
  suggestions: IconSuggestion[];
  message: string;
  localAttempted: boolean;
}

function cacheSlug(pkg: PsadtStudioPackage): string {
  const raw =
    pkg.metadata.applicationName?.trim() ||
    pkg.metadata.publisher?.trim() ||
    "app";
  const slug = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "app";
}

/** Stable cache under ProgramData so Tauri fs/asset scopes can allow reads. */
export function portalIconCacheDir(pkg: PsadtStudioPackage): string {
  return `C:\\ProgramData\\PSADT Studio\\Cache\\portal-icons\\${cacheSlug(pkg)}`;
}

export async function findPortalIconSuggestions(
  pkg: PsadtStudioPackage,
): Promise<PortalIconSuggestResult> {
  const source = pkg.sourceFiles.find((f) => f.kind === "msi" || f.kind === "exe");
  const cacheDir = portalIconCacheDir(pkg);
  const { fetchIconSuggestions } = await import("../services/tauriClient");
  return fetchIconSuggestions(
    pkg.metadata.applicationName,
    pkg.metadata.publisher,
    source?.path,
    cacheDir,
  );
}

export async function applySelectedPortalIcon(
  pkg: PsadtStudioPackage,
  suggestion: IconSuggestion,
): Promise<PortalIcon> {
  const outDir = portalIconCacheDir(pkg);
  const outPath = `${outDir}\\PortalIcon-512.png`;
  if (suggestion.sourceType === "local" && suggestion.filePath.toLowerCase().endsWith(".png")) {
    return {
      path: suggestion.filePath,
      fileName: "PortalIcon.png",
      suggestedFromSource: suggestion.source,
    };
  }
  const { mkdir, readFile, writeFile } = await import("@tauri-apps/plugin-fs");
  await mkdir(outDir, { recursive: true });
  const bytes = await readFile(suggestion.filePath);
  await writeFile(outPath, bytes);
  return {
    path: outPath,
    fileName: "PortalIcon.png",
    suggestedFromSource: suggestion.source,
  };
}

export function packageMissingPortalIcon(pkg: PsadtStudioPackage): boolean {
  return !pkg.portalIcon.path?.trim();
}
