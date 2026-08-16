import { useApp } from "../../store/AppContext";
import { Icon } from "../Icon";
import { showToast } from "../../utils/toast";
import {
  IntuneResultPanel,
  INTUNE_INSTALL_CMD,
  INTUNE_UNINSTALL_CMD,
} from "../IntuneResultPanel";
import { registryDetectionKey } from "../../types/registryTracking";
import { detectionTypeLabel } from "../../core/detectionLabel";
import { intuneInfoFilePath } from "../../utils/paths";
import { openPathSafely } from "../../utils/safeOpen";
import { LearnMore } from "../LearnMore";

function copy(text: string, label: string) {
  void navigator.clipboard
    .writeText(text)
    .then(() => showToast(`${label} copied.`, "success"))
    .catch(() => showToast("Could not copy to clipboard.", "error"));
}

export function IntuneTab() {
  const {
    pkg,
    settings,
    buildIntuneWinForCurrent,
    intuneBuilding,
    intuneResult,
    setSection,
    setDetailTab,
  } = useApp();

  const hasUtil = !!settings.intuneWinAppUtilPath?.trim();
  const packageFolder = pkg.lastExportPath?.trim() ?? "";
  const ready = !!packageFolder;
  const company = pkg.registryTracking.companyName || settings.companyName;
  const appName = pkg.registryTracking.applicationName || pkg.metadata.applicationName;
  const registryKey = pkg.registryTracking.enabled
    ? registryDetectionKey(company, appName)
    : "";
  const detectionRule = registryKey
    ? `${registryKey}\\InstallStatus = Installed AND Version = ${pkg.metadata.version}`
    : detectionTypeLabel(pkg);

  const versionPart = pkg.metadata.version ? `_${pkg.metadata.version}` : "";
  const desiredName = `${pkg.metadata.applicationName || "App"}${versionPart}`.replace(/\s+/g, "_");
  const builtPath = pkg.intuneWinPath?.trim();
  const expectedPath = packageFolder
    ? `${packageFolder}\\Intune\\${desiredName}.intunewin`
    : "";

  let status: { label: string; cls: string };
  if (!hasUtil) status = { label: "Missing IntuneWinAppUtil", cls: "warn" };
  else if (intuneResult && !intuneResult.success) status = { label: "Error", cls: "err" };
  else if (builtPath) status = { label: "Built", cls: "ok" };
  else status = { label: "Not built", cls: "warn" };

  const openIntuneFolder = async () => {
    const folder = builtPath
      ? builtPath.replace(/\\[^\\]+\.intunewin$/i, "")
      : packageFolder
        ? `${packageFolder}\\IntuneWin`
        : "";
    if (!folder) {
      showToast("Build the PSADT package first.", "warn");
      return;
    }
    await openPathSafely(folder, "folder", "Open Intune Folder");
  };

  const exportInstructions = async () => {
    const infoPath =
      intuneResult?.infoFilePath?.trim() ||
      (packageFolder ? intuneInfoFilePath(packageFolder) : "");
    if (!infoPath) {
      showToast("Build IntuneWin first to generate Intune-Install-Info.txt.", "warn");
      return;
    }
    await openPathSafely(infoPath, "file", "View Intune Instructions");
  };

  return (
    <div className="forge-intune">
      <section className="panel">
        <div className="panel-head">
          <h3>Intune Win32 App</h3>
          <span className={`status-pill ${status.cls}`}>{status.label}</span>
        </div>
        <p className="muted" style={{ marginTop: 0 }}>
          Build a .intunewin and upload it as a Win32 app.{" "}
          <LearnMore article="intunewin" /> · <LearnMore article="upload-to-intune" text="Upload guide" />
        </p>

        {!ready && (
          <div className="alert warn">
            Build the PSADT package first (New Package wizard or open a package from Package Library).
          </div>
        )}
        {!hasUtil && (
          <div className="alert warn">
            IntuneWinAppUtil.exe is not configured.{" "}
            <button type="button" className="btn-link" onClick={() => setSection("settings")}>
              Select the tool in Settings
            </button>{" "}
            or{" "}
            <a
              href="https://github.com/microsoft/Microsoft-Win32-Content-Prep-Tool"
              target="_blank"
              rel="noreferrer"
            >
              download Microsoft Win32 Content Prep Tool
            </a>
            .
          </div>
        )}

        <div className="preview-block">
          <label>IntuneWin path</label>
          <pre>{builtPath || expectedPath || "—"}</pre>
        </div>

        <div className="intune-grid">
          <div className="intune-field">
            <label>Deployment Install Command</label>
            <div className="code-row">
              <code>{INTUNE_INSTALL_CMD}</code>
              <button type="button" className="btn btn-ghost" onClick={() => copy(INTUNE_INSTALL_CMD, "Deployment Install Command")}>
                <Icon name="copy" size={14} />
              </button>
            </div>
          </div>
          <div className="intune-field">
            <label>Deployment Uninstall Command</label>
            <div className="code-row">
              <code>{INTUNE_UNINSTALL_CMD}</code>
              <button type="button" className="btn btn-ghost" onClick={() => copy(INTUNE_UNINSTALL_CMD, "Deployment Uninstall Command")}>
                <Icon name="copy" size={14} />
              </button>
            </div>
          </div>
          <div className="intune-field full">
            <label>Detection Method</label>
            <div className="code-row">
              <pre>{detectionRule}</pre>
              <button type="button" className="btn btn-ghost" onClick={() => copy(detectionRule, "Detection Method")}>
                <Icon name="copy" size={14} />
              </button>
            </div>
          </div>
        </div>

        <div className="button-row">
          <button
            type="button"
            className="btn btn-build"
            disabled={!ready || !hasUtil || intuneBuilding}
            onClick={() => void buildIntuneWinForCurrent()}
          >
            <Icon name="cloud" size={16} /> {intuneBuilding ? "Building…" : "Build IntuneWin"}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={!packageFolder}
            onClick={() => void openIntuneFolder()}
          >
            <Icon name="external" size={14} /> Open Intune Folder
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => copy(INTUNE_INSTALL_CMD, "Install Command")}>
            Copy Install Command
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => copy(INTUNE_UNINSTALL_CMD, "Uninstall Command")}>
            Copy Uninstall Command
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => copy(detectionRule, "Detection Method")}>
            Copy Detection Method
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => void exportInstructions()}>
            Export Intune Instructions
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => setDetailTab("detection")}>
            Registry Tracking
          </button>
        </div>
      </section>

      {intuneResult && (
        <section className="panel">
          <IntuneResultPanel result={intuneResult} packageFolder={packageFolder} />
        </section>
      )}
    </div>
  );
}
