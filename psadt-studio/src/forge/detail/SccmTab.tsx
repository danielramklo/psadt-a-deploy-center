import { useApp } from "../../store/AppContext";
import { Icon } from "../Icon";
import { showToast } from "../../utils/toast";

const INSTALL = 'Invoke-AppDeployToolkit.exe -DeploymentType Install -DeployMode Silent';
const UNINSTALL = 'Invoke-AppDeployToolkit.exe -DeploymentType Uninstall -DeployMode Silent';

function copy(text: string, label: string) {
  void navigator.clipboard
    .writeText(text)
    .then(() => showToast(`${label} copied.`, "success"))
    .catch(() => showToast("Could not copy.", "error"));
}

export function SccmTab() {
  const { pkg } = useApp();
  const detectionFile = `%ProgramData%\\${pkg.registryTracking.companyName || "Company"}\\Detection\\${
    pkg.metadata.applicationName || "App"
  }`;

  return (
    <div className="sccm-tab">
      <section className="panel">
        <h3>Configuration Manager (SCCM)</h3>
        <p className="muted">Use these commands in an Application deployment in ConfigMgr.</p>
        <div className="intune-field">
          <label>Install Command</label>
          <div className="code-row">
            <code>{INSTALL}</code>
            <button type="button" className="btn btn-ghost" onClick={() => copy(INSTALL, "Install Command")}>
              <Icon name="copy" size={14} />
            </button>
          </div>
        </div>
        <div className="intune-field">
          <label>Uninstall Command</label>
          <div className="code-row">
            <code>{UNINSTALL}</code>
            <button type="button" className="btn btn-ghost" onClick={() => copy(UNINSTALL, "Uninstall Command")}>
              <Icon name="copy" size={14} />
            </button>
          </div>
        </div>
        <div className="intune-field">
          <label>Detection Method (suggested)</label>
          <pre>{`Registry / Script detection.\nRecommended: use the Registry Tracking key.\nOptional file detection: ${detectionFile}`}</pre>
        </div>
      </section>
    </div>
  );
}
