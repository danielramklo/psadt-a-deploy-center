export type BuildStatus = "success" | "failed" | "warning";

export interface BuildHistoryEntry {
  id: string;
  buildDate: string;
  version: string;
  status: BuildStatus;
  durationMs: number;
  outputFolder: string;
  intuneWinPath?: string;
  errors: string[];
  warnings: string[];
  psadtVersion: string;
}

export function createBuildHistoryEntry(
  partial: Partial<BuildHistoryEntry>,
): BuildHistoryEntry {
  return {
    id: crypto.randomUUID(),
    buildDate: partial.buildDate ?? new Date().toISOString(),
    version: partial.version ?? "",
    status: partial.status ?? "success",
    durationMs: partial.durationMs ?? 0,
    outputFolder: partial.outputFolder ?? "",
    intuneWinPath: partial.intuneWinPath,
    errors: partial.errors ?? [],
    warnings: partial.warnings ?? [],
    psadtVersion: partial.psadtVersion ?? "4.1.8",
  };
}
