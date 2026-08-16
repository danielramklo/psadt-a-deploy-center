import { useApp } from "../../../store/AppContext";
import { applySilentVerificationToPackage } from "../../../core/silentSwitch/verificationEngine";
import type { SilentSwitchVerificationResult } from "../../../core/silentSwitch/types";
import { SilentSwitchPanel } from "../SilentSwitchPanel";
import { verifySilentSwitchForExe } from "../../../core/silentSwitch/verificationEngine";
import { DeploymentActionsEditor } from "../DeploymentActionsEditor";
import { showToast } from "../../../utils/toast";

export function InstallationStep() {
  const { pkg, updatePackage } = useApp();
  const exeFiles = pkg.sourceFiles.filter((f) => f.kind === "exe");
  const msiFiles = pkg.sourceFiles.filter((f) => f.kind === "msi");
  const exeFile = exeFiles[0];
  const isExe = pkg.packageMode === "exe" || Boolean(exeFile);
  const installMsi = pkg.installActions.find((a) => a.type === "installMsi");
  const installExe = pkg.installActions.find((a) => a.type === "installExe");

  const reverify = async () => {
    if (!exeFile?.path) return;
    showToast("Kör Silent Switch Verification Engine…", "info");
    const verification = await verifySilentSwitchForExe({
      filePath: exeFile.path,
      fileName: exeFile.fileName,
      productName: pkg.metadata.applicationName,
      publisher: pkg.metadata.publisher,
      originalFileName: exeFile.fileName,
    });
    updatePackage((p) => applySilentVerificationToPackage(p, verification));
    showToast("Silent switch-analys uppdaterad.", "success");
  };

  return (
    <div className="wizard-step">
      <h2>Installation</h2>
      <p className="lead">
        Föreslagen PSADT v4-kod skapades automatiskt. För EXE verifieras silent switches
        innan de används i produktion.
      </p>

      {isExe && pkg.silentSwitchVerification && exeFile?.path && (
        <SilentSwitchPanel
          verification={pkg.silentSwitchVerification}
          filePath={exeFile.path}
          onApplySwitch={(sw) => {
            updatePackage((p) => {
              const v: SilentSwitchVerificationResult = {
                ...p.silentSwitchVerification!,
                suggestedSwitch: sw,
              };
              return applySilentVerificationToPackage(p, v);
            });
          }}
          onVerificationUpdate={(v) => {
            updatePackage((p) => ({ ...p, silentSwitchVerification: v }));
          }}
        />
      )}

      {isExe && !pkg.silentSwitchVerification && (
        <div className="portal-icon-warning">
          Silent switch är inte analyserad. Importera EXE igen eller klicka nedan.
          <div className="button-row" style={{ marginTop: "0.75rem" }}>
            <button type="button" className="btn btn-primary" onClick={() => void reverify()}>
              Kör verifiering
            </button>
          </div>
        </div>
      )}

      {pkg.packageMode === "msi" && msiFiles.length > 1 && installMsi?.type === "installMsi" && (
        <div className="form-field">
          <label>MSI installer file (multiple MSI detected)</label>
          <select
            value={installMsi.fileName || ""}
            onChange={(e) =>
              updatePackage((p) => ({
                ...p,
                installActions: p.installActions.map((a) =>
                  a.type === "installMsi" ? { ...a, fileName: e.target.value } : a,
                ),
              }))
            }
          >
            <option value="">Select MSI file…</option>
            {msiFiles.map((f) => (
              <option key={f.id} value={f.fileName}>
                {f.fileName}
              </option>
            ))}
          </select>
        </div>
      )}

      {pkg.packageMode === "exe" && exeFiles.length > 1 && installExe?.type === "installExe" && (
        <div className="form-field">
          <label>EXE installer file (multiple EXE detected)</label>
          <select
            value={installExe.fileName || ""}
            onChange={(e) =>
              updatePackage((p) => ({
                ...p,
                installActions: p.installActions.map((a) =>
                  a.type === "installExe" ? { ...a, fileName: e.target.value } : a,
                ),
              }))
            }
          >
            <option value="">Select EXE file…</option>
            {exeFiles.map((f) => (
              <option key={f.id} value={f.fileName}>
                {f.fileName}
              </option>
            ))}
          </select>
        </div>
      )}

      <DeploymentActionsEditor />

      <ul className="check-list">
        <li>
          {pkg.installActions.some((a) => a.enabled) ? "✓" : "○"} Install actions:{" "}
          {pkg.installActions.length}
        </li>
        <li>
          {pkg.uninstallActions.some((a) => a.enabled) ? "✓" : "○"} Uninstall actions:{" "}
          {pkg.uninstallActions.length}
        </li>
        {isExe && (
          <li>
            {pkg.silentSwitchVerification?.verificationLevel === "Verified"
              ? "✓"
              : pkg.silentSwitchVerification?.verificationLevel === "Likely"
                ? "!"
                : "○"}{" "}
            Silent switch: {pkg.silentSwitchVerification?.confidenceLabel ?? "Ej analyserad"}
          </li>
        )}
      </ul>
    </div>
  );
}
