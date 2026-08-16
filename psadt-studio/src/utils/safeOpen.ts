import { invoke } from "@tauri-apps/api/core";
import type { PathInspectionResult } from "../services/explorer";
import { normalizePath, isWindowsDriveAbsolute } from "./paths";
import { showToast } from "./toast";

export type OpenPathType = "folder" | "file";

function debugOpenLog(params: {
  buttonName: string;
  requestedPath: string;
  resolvedPath: string;
  exists: boolean;
  type: OpenPathType;
  result: string;
}) {
  console.log(
    [
      `[${params.buttonName}]`,
      `Requested: ${params.requestedPath || "(empty)"}`,
      `Resolved: ${params.resolvedPath || "(empty)"}`,
      `Exists: ${String(params.exists)}`,
      `Type: ${params.type}`,
      `Open result: ${params.result}`,
    ].join("\n"),
  );
}

export async function openPathSafely(
  path: string | null | undefined,
  type: OpenPathType,
  buttonName: string,
): Promise<boolean> {
  const requestedPath = normalizePath(`${path ?? ""}`);
  if (!requestedPath) {
    const reason = "Path is empty.";
    debugOpenLog({
      buttonName,
      requestedPath,
      resolvedPath: "",
      exists: false,
      type,
      result: reason,
    });
    showToast(
      `Path could not be opened because it is missing or invalid.\nRequested path: (empty)\nResolved path: (empty)\nReason: ${reason}`,
      "error",
    );
    return false;
  }

  if (!isWindowsDriveAbsolute(requestedPath)) {
    const reason = "Path is not an absolute Windows path with drive letter.";
    debugOpenLog({
      buttonName,
      requestedPath,
      resolvedPath: "",
      exists: false,
      type,
      result: reason,
    });
    showToast(
      `Path could not be opened because it is missing or invalid.\nRequested path: ${requestedPath}\nResolved path: (empty)\nReason: ${reason}`,
      "error",
    );
    return false;
  }

  try {
    const inspected = await invoke<PathInspectionResult>("open_path_safely", {
      path: requestedPath,
      kind: type,
    });

    if (inspected.reason) {
      debugOpenLog({
        buttonName,
        requestedPath: inspected.requestedPath,
        resolvedPath: inspected.resolvedPath,
        exists: inspected.exists,
        type,
        result: inspected.reason,
      });
      showToast(
        `Path could not be opened because it is missing or invalid.\nRequested path: ${inspected.requestedPath}\nResolved path: ${inspected.resolvedPath || "(empty)"}\nReason: ${inspected.reason}`,
        "error",
      );
      return false;
    }

    debugOpenLog({
      buttonName,
      requestedPath: inspected.requestedPath,
      resolvedPath: inspected.resolvedPath,
      exists: inspected.exists,
      type,
      result: "Success",
    });
    return true;
  } catch (err) {
    const message = String(err);
    debugOpenLog({
      buttonName,
      requestedPath,
      resolvedPath: "",
      exists: false,
      type,
      result: message,
    });
    showToast(
      `Path could not be opened because it is missing or invalid.\nRequested path: ${requestedPath}\nResolved path: (unknown)\nReason: ${message}`,
      "error",
    );
    return false;
  }
}
