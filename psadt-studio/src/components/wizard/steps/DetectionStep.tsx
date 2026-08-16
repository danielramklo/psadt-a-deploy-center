import { useApp } from "../../../store/AppContext";
import { WizardFooter } from "../WizardFooter";
import type { DetectionRule, DetectionRuleType } from "../../../types/detection";
import { registryDetectionKey } from "../../../types/registryTracking";
import { createRegistryDetectionRules } from "../../../core/registryDetection";
import { PSADT_VERSION } from "../../../core/invokeScriptGenerator";
import { logButtonClick, showToast } from "../../../utils/toast";

function createRule(type: DetectionRuleType): DetectionRule {
  const base = { id: crypto.randomUUID(), label: type, enabled: true };
  switch (type) {
    case "msiProductCode":
      return { ...base, type, productCode: "" };
    case "fileExists":
      return { ...base, type, path: "" };
    case "registryKeyExists":
      return { ...base, type, key: "HKLM:\\Software\\" };
    case "registryValueEquals":
      return { ...base, type, key: "", name: "InstallStatus", expectedValue: "Installed" };
    case "customScript":
      return { ...base, type, script: "exit 0" };
    default:
      return { ...base, type: "fileExists", path: "" };
  }
}

const REGISTRY_VALUE_NAMES = [
  "DisplayName",
  "Version",
  "Publisher",
  "ProductCode",
  "InstallDate",
  "InstallTime",
  "InstallStatus = Installed",
  "PackageEngine = PSADT Studio",
  `PSADTVersion = ${PSADT_VERSION}`,
];

export function DetectionStep() {
  const { pkg, settings, updatePackage, getDetectionScript, goNext, goBack } = useApp();
  const company =
    pkg.registryTracking.companyName.trim() ||
    settings.companyName.trim() ||
    "Ramklo";
  const regKey = registryDetectionKey(company, pkg.metadata.applicationName);

  const resetRegistryDetection = () => {
    logButtonClick("Återställ registry-detection");
    updatePackage((p) => ({
      ...p,
      registryTracking: { ...p.registryTracking, enabled: true, companyName: company },
      detectionRules: createRegistryDetectionRules(
        company,
        p.metadata.applicationName,
        p.metadata.version,
        true,
      ),
    }));
    showToast("Registry-detection återställd.", "success");
  };

  const detectionMethod =
    pkg.packageMode === "msi" && pkg.msiMetadata?.productCode?.trim()
      ? "MSI ProductCode + version (with registry tracking fallback)"
      : pkg.detectionRules.some((r) => r.type === "customScript")
        ? "Custom detection script"
        : pkg.detectionRules.some((r) => r.type === "fileVersion")
          ? "File path + minimum file version"
          : pkg.detectionRules.some((r) => r.type === "registryValueEquals")
            ? "Registry uninstall/tracking values"
            : "Registry tracking key";
  const msiProductCode = pkg.msiMetadata?.productCode?.trim() ?? "";
  const minimumVersion = pkg.metadata.version.trim() || "Not set";
  const fileRule = pkg.detectionRules.find((r) => r.type === "fileVersion");
  const uninstallRule = pkg.detectionRules.find((r) => r.type === "registryValueEquals");
  const hasCustom = pkg.detectionRules.some((r) => r.type === "customScript");

  return (
    <div className="wizard-step">
      <h2>Detection</h2>
      <p className="lead">
        Registry-nyckel skrivs i Invoke-AppDeployToolkit.ps1 vid lyckad installation. Build
        blockeras om tracking saknas.
      </p>

      <div className="recommend-box">
        <h3>Installationen kommer skapa</h3>
        <p className="mono">{regKey}</p>
        <p className="muted">Värden:</p>
        <ul className="registry-value-list">
          {REGISTRY_VALUE_NAMES.map((v) => (
            <li key={v}>{v}</li>
          ))}
        </ul>
        <p className="muted">
          Intune/SCCM: <strong>InstallStatus</strong> equals <strong>Installed</strong>
        </p>
      </div>

      <div className="form-field">
        <label>Registry vid avinstallation (standard: behåll nyckel och sätt Uninstalled)</label>
        <select
          value={pkg.registryTracking.uninstallMode}
          onChange={(e) =>
            updatePackage((p) => ({
              ...p,
              registryTracking: {
                ...p.registryTracking,
                enabled: true,
                uninstallMode: e.target.value as "setUninstalled" | "removeKey",
              },
            }))
          }
        >
          <option value="removeKey">Ta bort registry-nyckel vid avinstallation (standard)</option>
          <option value="setUninstalled">
            Sätt InstallStatus = Uninstalled (+ UninstallDate/Time)
          </option>
        </select>
      </div>

      <div className="panel-card">
        <h3>Intune detection</h3>
        <div className="summary-grid">
          <div>
            <span className="muted">Detection method</span>
            <div>{detectionMethod}</div>
          </div>
          <div>
            <span className="muted">ProductCode</span>
            <div className="mono">{msiProductCode || "Not set"}</div>
          </div>
          <div>
            <span className="muted">DisplayName</span>
            <div>{pkg.metadata.applicationName || "Not set"}</div>
          </div>
          <div>
            <span className="muted">MinimumVersion</span>
            <div>{minimumVersion}</div>
          </div>
          <div>
            <span className="muted">Registry tracking key</span>
            <div className="mono">{regKey}</div>
          </div>
          <div>
            <span className="muted">File path</span>
            <div className="mono">
              {fileRule && fileRule.type === "fileVersion" ? fileRule.path : "Not configured"}
            </div>
          </div>
          <div>
            <span className="muted">Registry uninstall DisplayName/Version</span>
            <div className="mono">
              {uninstallRule && uninstallRule.type === "registryValueEquals"
                ? `${uninstallRule.key} :: ${uninstallRule.name}`
                : "Not configured"}
            </div>
          </div>
          <div>
            <span className="muted">Custom script</span>
            <div>{hasCustom ? "Configured" : "Not configured"}</div>
          </div>
        </div>
      </div>

      <div className="chip-row">
        {(
          ["registryValueEquals", "msiProductCode", "fileExists", "customScript"] as DetectionRuleType[]
        ).map((t) => (
          <button
            key={t}
            type="button"
            className="btn btn-secondary"
            onClick={() =>
              updatePackage((p) => ({
                ...p,
                detectionRules: [...p.detectionRules, createRule(t)],
              }))
            }
          >
            + {t}
          </button>
        ))}
        <button type="button" className="btn btn-ghost" onClick={resetRegistryDetection}>
          Återställ standard
        </button>
      </div>

      {pkg.detectionRules.map((rule) => (
        <div key={rule.id} className="panel-card compact">
          <label>
            <input
              type="checkbox"
              checked={rule.enabled}
              onChange={(e) =>
                updatePackage((p) => ({
                  ...p,
                  detectionRules: p.detectionRules.map((r) =>
                    r.id === rule.id ? { ...r, enabled: e.target.checked } : r,
                  ),
                }))
              }
            />{" "}
            {rule.label}
          </label>
        </div>
      ))}

      <details className="details-block">
        <summary>Intune/SCCM detection script</summary>
        <pre className="code-preview">{getDetectionScript()}</pre>
        <div className="button-row" style={{ marginTop: "0.5rem" }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              void navigator.clipboard.writeText(getDetectionScript());
              showToast("Detection script copied.", "success");
            }}
          >
            Export detection script
          </button>
        </div>
      </details>

      <WizardFooter step="detection" onBack={goBack} onNext={goNext} />
    </div>
  );
}
