import { useMemo } from "react";
import { useApp } from "../../store/AppContext";
import { Icon } from "../Icon";
import { createVariable } from "../../types/variables";
import { buildCommandPreview } from "../../core/commandPreview";
import { CommandPreviewSections } from "../../components/package/CommandPreviewSections";
import type { PackageArguments } from "../../types/arguments";
import { resolvedCommands } from "../../core/argumentPreview";
import { LearnMore } from "../LearnMore";

export function ArgumentsTab() {
  const { pkg, updatePackage } = useApp();
  const args = pkg.arguments;
  const preview = useMemo(() => buildCommandPreview(pkg), [pkg]);
  const installerArgs = resolvedCommands(pkg);

  const setArgs = (updater: (a: PackageArguments) => PackageArguments) =>
    updatePackage((p) => ({ ...p, arguments: updater(p.arguments) }));

  const setInstall = (patch: Partial<PackageArguments["install"]>) =>
    setArgs((a) => ({ ...a, install: { ...a.install, ...patch } }));
  const setUninstall = (patch: Partial<PackageArguments["uninstall"]>) =>
    setArgs((a) => ({ ...a, uninstall: { ...a.uninstall, ...patch } }));
  const setRepair = (patch: Partial<PackageArguments["repair"]>) =>
    setArgs((a) => ({ ...a, repair: { ...a.repair, ...patch } }));

  const addVariable = () =>
    updatePackage((p) => ({ ...p, variables: [...p.variables, createVariable()] }));
  const updateVariable = (id: string, patch: Partial<ReturnType<typeof createVariable>>) =>
    updatePackage((p) => ({
      ...p,
      variables: p.variables.map((v) => (v.id === id ? { ...v, ...patch } : v)),
    }));
  const removeVariable = (id: string) =>
    updatePackage((p) => ({ ...p, variables: p.variables.filter((v) => v.id !== id) }));

  return (
    <div className="arguments-tab">
      <p className="page-help">
        Configure silent install, uninstall and repair switches. <LearnMore article="arguments" />
      </p>
      <section className="panel">
        <h3>Install Arguments</h3>
        <p className="muted">
          These values become <code className="inline-code">-ArgumentList</code> /{" "}
          <code className="inline-code">-AdditionalArgumentList</code> on{" "}
          <code className="inline-code">Start-ADTMsiProcess</code> or{" "}
          <code className="inline-code">Start-ADTProcess</code> — not the Intune install command.
        </p>
        <div className="form-grid">
          <label className="form-field">
            <span>MSI arguments</span>
            <input
              type="text"
              value={args.install.msiArguments}
              placeholder="/qn"
              onChange={(e) => setInstall({ msiArguments: e.target.value })}
            />
          </label>
          <label className="form-field">
            <span>EXE silent arguments</span>
            <input
              type="text"
              value={args.install.exeSilentArguments}
              placeholder="/S or /verysilent"
              onChange={(e) => setInstall({ exeSilentArguments: e.target.value })}
            />
          </label>
          <label className="form-field">
            <span>Custom properties</span>
            <input
              type="text"
              value={args.install.customProperties}
              placeholder='LICENSEKEY="{LicenseKey}" SERVER="{ServerName}"'
              onChange={(e) => setInstall({ customProperties: e.target.value })}
            />
          </label>
          <label className="form-field">
            <span>Transforms (.mst)</span>
            <input
              type="text"
              value={args.install.transforms}
              placeholder="custom.mst"
              onChange={(e) => setInstall({ transforms: e.target.value })}
            />
          </label>
          <label className="form-field">
            <span>Log arguments</span>
            <input
              type="text"
              value={args.install.logArguments}
              placeholder='/l*v "$logPath"'
              onChange={(e) => setInstall({ logArguments: e.target.value })}
            />
          </label>
          <label className="form-field checkbox">
            <input
              type="checkbox"
              checked={args.install.suppressReboot}
              onChange={(e) => setInstall({ suppressReboot: e.target.checked })}
            />
            <span>Suppress restart (/norestart)</span>
          </label>
        </div>
      </section>

      <section className="panel">
        <h3>Uninstall Arguments</h3>
        <div className="form-grid">
          <label className="form-field">
            <span>MSI uninstall arguments</span>
            <input
              type="text"
              value={args.uninstall.msiArguments}
              placeholder="/qn"
              onChange={(e) => setUninstall({ msiArguments: e.target.value })}
            />
          </label>
          <label className="form-field">
            <span>EXE uninstall arguments</span>
            <input
              type="text"
              value={args.uninstall.exeUninstallArguments}
              placeholder="/S /uninstall"
              onChange={(e) => setUninstall({ exeUninstallArguments: e.target.value })}
            />
          </label>
          <label className="form-field">
            <span>Product code</span>
            <input
              type="text"
              value={args.uninstall.productCode}
              placeholder={pkg.msiMetadata?.productCode || "{Product-GUID}"}
              onChange={(e) => setUninstall({ productCode: e.target.value })}
            />
          </label>
          <label className="form-field">
            <span>Custom uninstall string</span>
            <input
              type="text"
              value={args.uninstall.customUninstallString}
              placeholder="(overrides PSADT uninstall action if set)"
              onChange={(e) => setUninstall({ customUninstallString: e.target.value })}
            />
          </label>
        </div>
      </section>

      <section className="panel">
        <h3>Repair Arguments</h3>
        <label className="form-field checkbox">
          <input
            type="checkbox"
            checked={args.repair.enabled}
            onChange={(e) => setRepair({ enabled: e.target.checked })}
          />
          <span>Repair enabled</span>
        </label>
        {args.repair.enabled && (
          <div className="form-grid">
            <label className="form-field">
              <span>Repair command</span>
              <input
                type="text"
                value={args.repair.command}
                placeholder="(empty = Start-ADTMsiProcess -Action Repair for MSI)"
                onChange={(e) => setRepair({ command: e.target.value })}
              />
            </label>
            <label className="form-field">
              <span>Repair arguments</span>
              <input
                type="text"
                value={args.repair.arguments}
                placeholder="/qn"
                onChange={(e) => setRepair({ arguments: e.target.value })}
              />
            </label>
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel-head">
          <h3>Variables</h3>
          <button type="button" className="btn btn-secondary" onClick={addVariable}>
            <Icon name="plus" size={14} /> Add variable
          </button>
        </div>
        <p className="muted">
          Use in arguments as <code className="inline-code">{"{Name}"}</code>, e.g.{" "}
          <code className="inline-code">LICENSEKEY="{"{LicenseKey}"}"</code>. Secret values are masked in the preview.
        </p>
        {pkg.variables.length === 0 ? (
          <p className="muted empty-hint">No variables yet.</p>
        ) : (
          <div className="forge-table-wrap">
            <table className="forge-table vars">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Value</th>
                  <th>Secret</th>
                  <th>Description</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {pkg.variables.map((v) => (
                  <tr key={v.id}>
                    <td>
                      <input
                        type="text"
                        value={v.name}
                        placeholder="LicenseKey"
                        onChange={(e) => updateVariable(v.id, { name: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        type={v.secret ? "password" : "text"}
                        value={v.value}
                        placeholder="XXXXX-XXXXX-XXXXX"
                        onChange={(e) => updateVariable(v.id, { value: e.target.value })}
                      />
                    </td>
                    <td className="center">
                      <input
                        type="checkbox"
                        checked={v.secret}
                        onChange={(e) => updateVariable(v.id, { secret: e.target.checked })}
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        value={v.description}
                        placeholder="Description"
                        onChange={(e) => updateVariable(v.id, { description: e.target.value })}
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-ghost danger"
                        onClick={() => removeVariable(v.id)}
                      >
                        <Icon name="trash" size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel preview-panel">
        <h3>Command Preview</h3>
        <CommandPreviewSections preview={preview} />
        <details className="installer-args-details">
          <summary>Installer argument strings (used inside PSADT actions)</summary>
          <div className="preview-block">
            <label>Resolved MSI/EXE install args</label>
            <pre>{installerArgs.installMasked || "—"}</pre>
          </div>
          <div className="preview-block">
            <label>Resolved MSI/EXE uninstall args</label>
            <pre>{installerArgs.uninstallMasked || "—"}</pre>
          </div>
        </details>
      </section>
    </div>
  );
}
