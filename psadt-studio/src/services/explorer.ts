import { invoke } from "@tauri-apps/api/core";
import { openPathSafely } from "../utils/safeOpen";
import { normalizePath } from "../utils/paths";

export interface OpenPathResult {
  requestedPath: string;
  resolvedPath: string;
  exists: boolean;
}

export interface PathInspectionResult {
  requestedPath: string;
  resolvedPath: string;
  isAbsolute: boolean;
  exists: boolean;
  isFile: boolean;
  isDirectory: boolean;
  reason: string;
}

/** Open a path with validation — never falls back to Documents. */
export async function openInExplorer(path: string): Promise<OpenPathResult> {
  const requestedPath = normalizePath(path);
  const opened = await openPathSafely(requestedPath, "folder", "Open in Explorer");
  return {
    requestedPath,
    resolvedPath: requestedPath,
    exists: opened,
  };
}

export async function inspectPath(path: string): Promise<PathInspectionResult> {
  const requestedPath = normalizePath(path);
  return invoke<PathInspectionResult>("inspect_path", {
    path: requestedPath,
  });
}
