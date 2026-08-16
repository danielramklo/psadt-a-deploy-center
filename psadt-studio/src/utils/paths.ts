/** Strip Windows extended-length `\\?\` prefix before validation/open. */
export function stripWindowsVerbatimPrefix(path: string): string {
  if (path.startsWith("\\\\?\\UNC\\")) {
    return `\\\\${path.slice("\\\\?\\UNC\\".length)}`;
  }
  if (path.startsWith("\\\\?\\")) {
    return path.slice(4);
  }
  return path;
}

/** Normalize Windows path separators and trim whitespace. */
export function normalizePath(path: string): string {
  return stripWindowsVerbatimPrefix(path.trim().replace(/\//g, "\\"));
}

export function isWindowsDriveAbsolute(path: string): boolean {
  const normalized = normalizePath(path);
  return /^[a-zA-Z]:[\\/]/.test(normalized) || /^\\\\[^\\?]/.test(normalized);
}

/** Derive the Intune output folder for a PSADT package deployment root. */
export function intuneFolderForPackage(packageFolder: string): string {
  const root = normalizePath(packageFolder).replace(/\\+$/, "");
  return `${root}\\IntuneWin`;
}

/** Derive the expected Intune-Install-Info.txt path. */
export function intuneInfoFilePath(packageFolder: string): string {
  return `${intuneFolderForPackage(packageFolder)}\\Intune-Install-Info.txt`;
}

/** Pick the best folder to open in Explorer for Intune output. */
export function resolveIntuneExplorerTarget(
  packageFolder: string | undefined,
  intuneWinPath: string | undefined,
  infoFilePath: string | undefined,
): string {
  const win = intuneWinPath?.trim();
  if (win) {
    const normalized = normalizePath(win);
    const lower = normalized.toLowerCase();
    if (lower.endsWith(".intunewin")) {
      const idx = normalized.lastIndexOf("\\");
      return idx > 0 ? normalized.slice(0, idx) : normalized;
    }
    return normalized;
  }
  const info = infoFilePath?.trim();
  if (info) return normalizePath(info);
  if (packageFolder?.trim()) return intuneFolderForPackage(packageFolder);
  return "";
}
