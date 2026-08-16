import { Icon } from "./Icon";
import { openPathSafely } from "../utils/safeOpen";
import { showToast } from "../utils/toast";
import type { IntuneWinBuildResult } from "../services/tauriClient";
import {
  intuneFolderForPackage,
  intuneInfoFilePath,
  normalizePath,
  resolveIntuneExplorerTarget,
} from "../utils/paths";

import {
  DEPLOYMENT_INSTALL_CMD as INTUNE_INSTALL_CMD,
  DEPLOYMENT_UNINSTALL_CMD as INTUNE_UNINSTALL_CMD,
} from "../core/deployConstants";

export { INTUNE_INSTALL_CMD, INTUNE_UNINSTALL_CMD };

function formatBytes(n: number): string {
  if (!n) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

function copy(text: string, label: string) {
  void navigator.clipboard
    .writeText(text)
    .then(() => showToast(`${label} copied.`, "success"))
    .catch(() => showToast("Could not copy to clipboard.", "error"));
}

async function openExplorerTarget(
  packageFolder: string | undefined,
  result: IntuneWinBuildResult,
) {
  const target = resolveIntuneExplorerTarget(
    packageFolder,
    result.intuneWinPath,
    result.infoFilePath,
  );
  if (!target) {
    showToast("Intune output path is not available yet.", "warn");
    return;
  }
  await openPathSafely(target, "folder", "Open Intune Folder");
}

async function openIntuneInstructions(
  packageFolder: string | undefined,
  result: IntuneWinBuildResult,
) {
  const infoPath = normalizePath(
    result.infoFilePath?.trim() ||
      (packageFolder ? intuneInfoFilePath(packageFolder) : ""),
  );
  if (!infoPath) {
    showToast("Intune-Install-Info.txt path is not available.", "warn");
    return;
  }
  await openPathSafely(infoPath, "file", "View Intune Instructions");
}

export function IntuneResultPanel({
  result,
  packageFolder,
}: {
  result: IntuneWinBuildResult;
  packageFolder?: string;
}) {
  if (!result.success) {
    return (
      <div className="intune-result fail">
        <div className="ir-head err">
          <Icon name="list" size={18} /> IntuneWin build failed
        </div>
        <p className="ir-error">{result.error}</p>
        {result.exitCode !== 0 && (
          <p className="muted">Exit code: {result.exitCode}</p>
        )}
        {result.command && (
          <div className="preview-block">
            <label>Command executed</label>
            <pre>{result.command}</pre>
          </div>
        )}
        {result.log && (
          <div className="preview-block">
            <label>Output (stdout/stderr)</label>
            <pre className="ir-log">{result.log}</pre>
          </div>
        )}
        {result.recommendation && (
          <div className="recommend-box">
            <strong>Recommended action</strong>
            <p>{result.recommendation}</p>
          </div>
        )}
      </div>
    );
  }

  const fileName = result.intuneWinPath.split(/[/\\]/).pop() ?? result.intuneWinPath;
  const intuneFolder = packageFolder
    ? intuneFolderForPackage(packageFolder)
    : result.outputFolder;

  return (
    <div className="intune-result ok">
      <div className="ir-head ok">
        <Icon name="check" size={18} /> Intune package created successfully
      </div>
      <dl className="result-dl">
        <dt>IntuneWin file</dt>
        <dd>{fileName}</dd>
        <dt>Full path</dt>
        <dd className="mono">{result.intuneWinPath}</dd>
        <dt>Intune folder</dt>
        <dd className="mono">{intuneFolder}</dd>
        <dt>File size</dt>
        <dd>{formatBytes(result.fileSize)}</dd>
        <dt>Build time</dt>
        <dd>{(result.buildTimeMs / 1000).toFixed(1)} s</dd>
      </dl>
      <div className="button-row">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => void openExplorerTarget(packageFolder, result)}
        >
          <Icon name="external" size={14} /> Open Intune Folder
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => copy(result.intuneWinPath, "Path")}
        >
          <Icon name="copy" size={14} /> Copy Path
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => copy(INTUNE_INSTALL_CMD, "Install Command")}
        >
          Copy Install Command
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => copy(INTUNE_UNINSTALL_CMD, "Uninstall Command")}
        >
          Copy Uninstall Command
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => void openIntuneInstructions(packageFolder, result)}
        >
          View Intune Instructions
        </button>
      </div>
    </div>
  );
}
