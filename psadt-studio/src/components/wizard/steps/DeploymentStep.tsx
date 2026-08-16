import { useMemo, useState } from "react";
import { useApp } from "../../../store/AppContext";
import {
  buildDeploymentExport,
  buildIntuneJson,
  buildIntuneTxt,
  buildSccmTxt,
} from "../../../core/deploymentExport";
import { logButtonClick, showToast } from "../../../utils/toast";
import { writeTextFile } from "../../../services/tauriClient";

type DeployTab = "intune" | "sccm" | "graph";

async function copyText(text: string, label: string) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(`${label} kopierat.`, "success");
  } catch {
    showToast("Kunde inte kopiera till urklipp.", "error");
  }
}

export function DeploymentStep() {
  const { pkg, settings } = useApp();
  const [tab, setTab] = useState<DeployTab>("intune");
  const data = useMemo(() => buildDeploymentExport(pkg, settings), [pkg, settings]);

  const exportTxt = async (content: string, name: string) => {
    const folder = pkg.metadata.outputFolder.trim() || "C:\\ProgramData\\PSADT Studio\\Exports";
    const path = `${folder.replace(/[/\\]+$/, "")}\\${name}`;
    try {
      await writeTextFile(path, content);
      showToast(`Exporterad: ${path}`, "success");
    } catch (err) {
      showToast(String(err), "error");
    }
  };

  return (
    <div className="wizard-step">
      <h2>Intune & Configuration Manager</h2>
      <p className="lead">
        Färdiga kommandon och detection för Win32-app (Intune) respektive SCCM-applikation.
        Dokumentation skapas även vid build: SupportFiles\Package-Documentation.md
      </p>

      <div className="deployment-tabs" role="tablist">
        {(
          [
            ["intune", "Intune"],
            ["sccm", "Configuration Manager"],
            ["graph", "Microsoft Graph"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            className={`deployment-tab ${tab === id ? "active" : ""}`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "intune" && (
        <div className="deployment-panel">
          <h3>Intune Win32</h3>
          <p className="muted small">Install command</p>
          <pre className="deployment-pre">{data.installCommand}</pre>
          <p className="muted small">Uninstall command</p>
          <pre className="deployment-pre">{data.uninstallCommand}</pre>
          <p className="muted small">Detection (registry)</p>
          <pre className="deployment-pre">{`Key: ${data.detectionRegistryKey}
Value: ${data.detectionValueName}
Equals: ${data.detectionExpected}`}</pre>
          <p className="muted small">Requirements & return codes</p>
          <pre className="deployment-pre">{`${data.requirements}
Architecture: ${data.architecture}

${data.returnCodes}`}</pre>
          <div className="deployment-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                logButtonClick("Kopiera Intune-kommandon");
                void copyText(buildIntuneTxt(data, pkg), "Intune-info");
              }}
            >
              Kopiera Intune-kommandon
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                void exportTxt(buildIntuneTxt(data, pkg), `${pkg.metadata.applicationName}-Intune.txt`);
              }}
            >
              Exportera TXT
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                void exportTxt(buildIntuneJson(data, pkg), `${pkg.metadata.applicationName}-Intune.json`);
              }}
            >
              Exportera JSON
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled
              title="Bygg paket först, sedan kör IntuneWinAppUtil mot deployment-mappen"
            >
              Bygg .intunewin (efter build)
            </button>
          </div>
        </div>
      )}

      {tab === "sccm" && (
        <div className="deployment-panel">
          <h3>Configuration Manager</h3>
          <p className="muted small">Install command</p>
          <pre className="deployment-pre">{data.installCommand}</pre>
          <p className="muted small">Uninstall command</p>
          <pre className="deployment-pre">{data.uninstallCommand}</pre>
          <p className="muted small">Detection script (PowerShell)</p>
          <pre className="deployment-pre">{data.detectionScript}</pre>
          <div className="deployment-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void copyText(data.installCommand, "Install command")}
            >
              Kopiera install command
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void copyText(data.uninstallCommand, "Uninstall command")}
            >
              Kopiera uninstall command
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void copyText(data.detectionScript, "Detection script")}
            >
              Exportera detection script
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                void exportTxt(buildSccmTxt(data, pkg), `${pkg.metadata.applicationName}-SCCM.txt`);
              }}
            >
              Exportera SCCM TXT
            </button>
          </div>
        </div>
      )}

      {tab === "graph" && (
        <div className="deployment-panel">
          <h3>Microsoft Graph (förberedd)</h3>
          <p className="muted">
            Inställningar för framtida uppladdning till Intune. Automatisk publicering är
            avstängd tills Graph-integrationen är klar.
          </p>
          <dl className="meta-dl">
            <dt>Tenant ID</dt>
            <dd>{settings.intuneGraph?.tenantId || "—"}</dd>
            <dt>Client ID</dt>
            <dd>{settings.intuneGraph?.clientId || "—"}</dd>
            <dt>Auth</dt>
            <dd>{settings.intuneGraph?.authMethod ?? "Device Code Flow"}</dd>
            <dt>Scope</dt>
            <dd className="mono small">
              {settings.intuneGraph?.scopePreview ?? "DeviceManagementApps.ReadWrite.All"}
            </dd>
          </dl>
          <button type="button" className="btn btn-secondary" disabled>
            Test connection
          </button>
          <button type="button" className="btn btn-primary" disabled style={{ marginLeft: "0.5rem" }}>
            Publicera till Intune
          </button>
          <p className="hint">Kommer i nästa version — konfigurera under Inställningar.</p>
        </div>
      )}
    </div>
  );
}
