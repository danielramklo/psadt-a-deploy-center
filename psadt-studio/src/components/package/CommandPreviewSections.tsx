import type { CommandPreview } from "../../core/commandPreview";

function Block({ label, value }: { label: string; value: string }) {
  return (
    <div className="preview-block">
      <label>{label}</label>
      <pre>{value || "—"}</pre>
    </div>
  );
}

export function CommandPreviewSections({ preview }: { preview: CommandPreview }) {
  return (
    <>
      <h4 className="cmd-section-title">Intune / SCCM Deployment Commands</h4>
      <Block label="Deployment Install Command" value={preview.deploymentInstall} />
      <Block label="Deployment Uninstall Command" value={preview.deploymentUninstall} />
      {preview.deploymentRepair !== "Not enabled" && (
        <Block label="Deployment Repair Command" value={preview.deploymentRepair} />
      )}

      <h4 className="cmd-section-title">Internal PSADT Actions</h4>
      <p className="muted cmd-section-hint">
        These lines are written into <code className="inline-code">Invoke-AppDeployToolkit.ps1</code>.
        Intune and SCCM run the deployment commands above — not raw msiexec.
      </p>
      <Block label="PSADT Install Action" value={preview.psadtInstall} />
      <Block label="PSADT Uninstall Action" value={preview.psadtUninstall} />
      {preview.psadtRepair !== "Not enabled" && (
        <Block label="PSADT Repair Action" value={preview.psadtRepair} />
      )}
      <Block label="Registry Tracking" value={preview.registryTrackingSummary} />
    </>
  );
}
