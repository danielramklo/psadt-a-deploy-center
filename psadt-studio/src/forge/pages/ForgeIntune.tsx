import { useApp } from "../../store/AppContext";
import { Icon } from "../Icon";
import { openPathInExplorer } from "../../services/tauriClient";
import { showToast } from "../../utils/toast";
import {
  IntuneResultPanel,
  INTUNE_INSTALL_CMD,
  INTUNE_UNINSTALL_CMD,
} from "../IntuneResultPanel";
import { registryDetectionKey } from "../../types/registryTracking";
import { detectionTypeLabel } from "../../core/detectionLabel";

function copy(text: string, label: string) {
  void navigator.clipboard
    .writeText(text)
    .then(() => showToast(`${label} kopierad.`, "success"))
    .catch(() => showToast("Kunde inte kopiera.", "error"));
}

export function ForgeIntune() {
  const {
    pkg,
    settings,
    buildIntuneWinForCurrent,
    intuneBuilding,
    intuneResult,
    setSection,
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
    ? `${registryKey}\\InstallStatus = Installed`
    : detectionTypeLabel(pkg);

  const versionPart = pkg.metadata.version ? `_${pkg.metadata.version}` : "";
  const desiredName = `${pkg.metadata.applicationName || "App"}${versionPart}`.replace(/\s+/g, "_");
  const builtPath = pkg.intuneWinPath?.trim();
  const expectedPath = packageFolder
    ? `${packageFolder}\\Intune\\${desiredName}.intunewin`
    : "";

  let status: { label: string; cls: string };
  if (!hasUtil) status = { label: "Saknar IntuneWinAppUtil", cls: "warn" };
  else if (intuneResult && !intuneResult.success) status = { label: "Fel", cls: "err" };
  else if (builtPath) status = { label: "Byggt", cls: "ok" };
  else status = { label: "Inte byggt", cls: "warn" };

  return (
    <div className="forge-intune">
      <section className="panel">
        <div className="panel-head">
          <h3>{pkg.metadata.applicationName || "Inget paket valt"}</h3>
          <span className={`status-pill ${status.cls}`}>{status.label}</span>
        </div>

        {!ready && (
          <div className="alert warn">
            Bygg PSADT-paketet först (Nytt paket → bygg, eller öppna ett paket i biblioteket).
          </div>
        )}
        {!hasUtil && (
          <div className="alert warn">
            IntuneWinAppUtil.exe saknas.{" "}
            <button type="button" className="btn-link" onClick={() => setSection("settings")}>
              Välj verktyget i Inställningar
            </button>{" "}
            eller{" "}
            <a
              href="https://github.com/microsoft/Microsoft-Win32-Content-Prep-Tool"
              target="_blank"
              rel="noreferrer"
            >
              ladda ner Microsoft Win32 Content Prep Tool
            </a>
            .
          </div>
        )}

        <div className="preview-block">
          <label>IntuneWin-sökväg</label>
          <pre>{builtPath || expectedPath || "—"}</pre>
        </div>

        <div className="intune-grid">
          <div className="intune-field">
            <label>Install command</label>
            <div className="code-row">
              <code>{INTUNE_INSTALL_CMD}</code>
              <button type="button" className="btn btn-ghost" onClick={() => copy(INTUNE_INSTALL_CMD, "Install command")}>
                <Icon name="copy" size={14} />
              </button>
            </div>
          </div>
          <div className="intune-field">
            <label>Uninstall command</label>
            <div className="code-row">
              <code>{INTUNE_UNINSTALL_CMD}</code>
              <button type="button" className="btn btn-ghost" onClick={() => copy(INTUNE_UNINSTALL_CMD, "Uninstall command")}>
                <Icon name="copy" size={14} />
              </button>
            </div>
          </div>
          <div className="intune-field full">
            <label>Detection-regel</label>
            <div className="code-row">
              <pre>{detectionRule}</pre>
              <button type="button" className="btn btn-ghost" onClick={() => copy(detectionRule, "Detection-regel")}>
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
            <Icon name="cloud" size={16} /> {intuneBuilding ? "Bygger…" : "Bygg IntuneWin"}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={!builtPath}
            onClick={() =>
              builtPath &&
              void openPathInExplorer(builtPath).catch((e) => showToast(String(e), "error"))
            }
          >
            <Icon name="external" size={14} /> Gå till Intune-mappen
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => copy(INTUNE_INSTALL_CMD, "Install command")}>
            Kopiera install command
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => copy(INTUNE_UNINSTALL_CMD, "Uninstall command")}>
            Kopiera uninstall command
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => copy(detectionRule, "Detection-regel")}>
            Kopiera detection-regel
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            disabled={!intuneResult?.infoFilePath}
            onClick={() =>
              intuneResult?.infoFilePath &&
              void openPathInExplorer(intuneResult.infoFilePath).catch((e) =>
                showToast(String(e), "error"),
              )
            }
          >
            Exportera Intune-instruktioner
          </button>
        </div>
      </section>

      {intuneResult && (
        <section className="panel">
          <IntuneResultPanel result={intuneResult} />
        </section>
      )}
    </div>
  );
}
