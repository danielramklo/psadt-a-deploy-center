import { useMemo } from "react";
import { getSuggestedInstallPreview, getSuggestedUninstallPreview } from "../../../core/msiImport";
import { clientLogPath, registryDetectionKey } from "../../../types/registryTracking";
import { useApp } from "../../../store/AppContext";
import { logButtonClick } from "../../../utils/toast";

export function ReviewStep() {
  const { pkg, settings, readyStatus, setWizardStep } = useApp();

  const company =
    pkg.registryTracking.companyName.trim() ||
    settings.companyName.trim() ||
    "Ramklo";
  const deploymentName =
    pkg.buildSettings.deploymentFolderName ||
    `${pkg.metadata.applicationName || "App"}-Deployment`;
  const outputPath = pkg.metadata.outputFolder
    ? `${pkg.metadata.outputFolder.replace(/[/\\]+$/, "")}\\${deploymentName}`
    : "—";
  const regKey = registryDetectionKey(company, pkg.metadata.applicationName);
  const logPath = clientLogPath(company, pkg.metadata.applicationName);

  const detectionSummary = useMemo(() => {
    const rule = pkg.detectionRules.find((r) => r.enabled);
    if (!rule) return "Ingen aktiv regel";
    if (rule.type === "registryValueEquals") {
      return `Registry: ${rule.key} → ${rule.name} = ${rule.expectedValue}`;
    }
    return rule.label;
  }, [pkg.detectionRules]);

  return (
    <div className="wizard-step">
      <h2>Granska</h2>
      <p className="lead">Detta skapas i det färdiga PSADT v4-paketet (ingen PSADTStudio-mapp).</p>

      <div className={`ready-banner ${readyStatus.ready ? "ok" : "pending"}`}>
        {readyStatus.ready ? (
          <>
            <strong>Klart att bygga: Ja</strong>
            <p>Alla obligatoriska delar finns på plats.</p>
          </>
        ) : (
          <>
            <strong>Klart att bygga: Nästan</strong>
            <p>Saknas: {readyStatus.missing.join(", ")}</p>
          </>
        )}
      </div>

      <div className="review-grid">
        <div className="panel-card">
          <h3>Färdig paketmapp</h3>
          <p className="mono">{outputPath}</p>
        </div>
        <div className="panel-card">
          <h3>Filer som kopieras</h3>
          <ul>
            {pkg.sourceFiles.map((f) => (
              <li key={f.id}>
                Files\{f.fileName}
              </li>
            ))}
            {!pkg.sourceFiles.length && <li className="muted">—</li>}
          </ul>
        </div>
        <div className="panel-card">
          <h3>Invoke-AppDeployToolkit.ps1</h3>
          <p>Uppdateras med install/uninstall och Post-Install registry via Set-ADTRegistryKey.</p>
        </div>
        <div className="panel-card">
          <h3>Registry detection key</h3>
          <p className="mono">{regKey}</p>
          <p className="muted">InstallStatus = Installed</p>
        </div>
        <div className="panel-card">
          <h3>Klientloggar</h3>
          <p>Klientloggar kommer sparas här:</p>
          <p className="mono">{logPath}</p>
        </div>
        <div className="panel-card">
          <h3>Install / Uninstall</h3>
          <pre className="code-preview small">{getSuggestedInstallPreview(pkg)}</pre>
          <pre className="code-preview small">{getSuggestedUninstallPreview(pkg)}</pre>
        </div>
        <div className="panel-card">
          <h3>Detection</h3>
          <p>{detectionSummary}</p>
        </div>
        <div className="panel-card">
          <h3>Portalikon</h3>
          <p>
            {pkg.portalIcon.path
              ? `SupportFiles\\${pkg.portalIcon.fileName}`
              : "Ingen (valfritt)"}
          </p>
        </div>
        <div className="panel-card">
          <h3>Global PSADT-branding</h3>
          <p className="muted">
            {settings.psadtBranding.appIconPath || settings.psadtBranding.bannerClassicPath
              ? "Kopieras till Assets\\ vid build (Inställningar)"
              : "Standard från mall"}
          </p>
        </div>
      </div>

      {!pkg.metadata.outputFolder.trim() && (
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => {
            logButtonClick("Review — Välj output-mapp");
            setWizardStep("appInfo");
          }}
        >
          Välj output-mapp
        </button>
      )}

    </div>
  );
}
