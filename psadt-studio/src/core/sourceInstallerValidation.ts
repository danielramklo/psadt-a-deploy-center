const PACKAGING_TOOL_PATTERN = /intunewinapputil\.exe$/i;

export const INVALID_SOURCE_INSTALLER_MESSAGE =
  "You selected IntuneWinAppUtil.exe as the application installer. This is the packaging tool, not the app installer. Please select the MSI or EXE for the application.";

/** True when the path points at IntuneWinAppUtil (a packaging tool, not an app installer). */
export function isPackagingToolInstaller(path: string): boolean {
  const base = path.trim().split(/[/\\]/).pop() ?? "";
  return PACKAGING_TOOL_PATTERN.test(base);
}

export function sourceInstallerPaths(pkg: { sourceFiles: { path: string; fileName: string }[] }): string[] {
  return pkg.sourceFiles.flatMap((f) => [f.path, f.fileName].filter(Boolean));
}

export function hasInvalidSourceInstaller(pkg: {
  sourceFiles: { path: string; fileName: string }[];
}): boolean {
  return sourceInstallerPaths(pkg).some(isPackagingToolInstaller);
}
