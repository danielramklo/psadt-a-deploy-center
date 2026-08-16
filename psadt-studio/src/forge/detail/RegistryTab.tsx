import { useApp } from "../../store/AppContext";
import { registryDetectionKey } from "../../types/registryTracking";
import { LearnMore } from "../LearnMore";

export function RegistryTab() {
  const { pkg, updatePackage } = useApp();
  const reg = pkg.registryTracking;

  const set = (patch: Partial<typeof reg>) =>
    updatePackage((p) => ({ ...p, registryTracking: { ...p.registryTracking, ...patch } }));

  return (
    <div className="registry-tab">
      <section className="panel">
        <h3>Registry Tracking</h3>
        <p className="muted">
          DeployCenter writes a tracking key during installation used for Intune and Configuration
          Manager detection. Default detection checks InstallStatus and Version.{" "}
          <LearnMore article="registry-tracking" />
        </p>
        <label className="form-field checkbox">
          <input
            type="checkbox"
            checked={reg.enabled}
            onChange={(e) => set({ enabled: e.target.checked })}
          />
          <span>Enable Registry Tracking</span>
        </label>
        {reg.enabled && (
          <div className="form-grid">
            <label className="form-field">
              <span>Company Name</span>
              <input
                type="text"
                value={reg.companyName}
                onChange={(e) => set({ companyName: e.target.value })}
              />
            </label>
            <label className="form-field">
              <span>Application Name</span>
              <input
                type="text"
                value={reg.applicationName}
                placeholder={pkg.metadata.applicationName}
                onChange={(e) => set({ applicationName: e.target.value })}
              />
            </label>
            <label className="form-field">
              <span>On Uninstall</span>
              <select
                value={reg.uninstallMode}
                onChange={(e) =>
                  set({ uninstallMode: e.target.value as typeof reg.uninstallMode })
                }
              >
                <option value="removeKey">Remove registry key</option>
                <option value="setUninstalled">Set InstallStatus = Uninstalled</option>
              </select>
            </label>
          </div>
        )}
        {reg.enabled && (
          <div className="preview-block">
            <label>Registry Key</label>
            <pre>
              {registryDetectionKey(
                reg.companyName,
                reg.applicationName || pkg.metadata.applicationName,
              )}
              {"\n"}InstallStatus = Installed
              {"\n"}Version = {pkg.metadata.version}
            </pre>
          </div>
        )}
      </section>
    </div>
  );
}
