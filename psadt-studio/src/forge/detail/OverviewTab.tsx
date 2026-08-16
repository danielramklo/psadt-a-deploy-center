import { useMemo } from "react";
import { useApp } from "../../store/AppContext";
import { buildCommandPreview } from "../../core/commandPreview";
import { CommandPreviewSections } from "../../components/package/CommandPreviewSections";
import { detectionTypeLabel } from "../../core/detectionLabel";
import {
  registryDetectionKey,
  clientLogPath,
} from "../../types/registryTracking";
import { PSADT_VERSION } from "../../core/deployConstants";
import {
  hasInvalidSourceInstaller,
  INVALID_SOURCE_INSTALLER_MESSAGE,
} from "../../core/sourceInstallerValidation";

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="ov-row">
      <span className="ov-label">{label}</span>
      <span className="ov-value">{value || "—"}</span>
    </div>
  );
}

export function OverviewTab() {
  const { pkg } = useApp();
  const preview = useMemo(() => buildCommandPreview(pkg), [pkg]);
  const reg = pkg.registryTracking;
  const lastBuild = pkg.buildHistory[pkg.buildHistory.length - 1];
  const sourcePath = pkg.sourceFiles[0]?.path ?? "";
  const invalidSource = hasInvalidSourceInstaller(pkg);

  return (
    <div className="overview-tab">
      {invalidSource && (
        <div className="alert error" role="alert">
          {INVALID_SOURCE_INSTALLER_MESSAGE}
        </div>
      )}

      <section className="panel">
        <h3>Commands</h3>
        <CommandPreviewSections preview={preview} />
      </section>

      <section className="panel">
        <h3>Summary</h3>
        <div className="ov-grid">
          <Row label="Detection Method" value={detectionTypeLabel(pkg)} />
          <Row
            label="Registry Tracking Key"
            value={
              reg.enabled
                ? registryDetectionKey(reg.companyName, reg.applicationName || pkg.metadata.applicationName)
                : "Disabled"
            }
          />
          <Row
            label="Log Path"
            value={clientLogPath(reg.companyName, reg.applicationName || pkg.metadata.applicationName)}
          />
          <Row label="Output Folder" value={pkg.metadata.outputFolder} />
          <Row
            label="Source Installer"
            value={sourcePath}
          />
          <Row label="PSADT Version" value={PSADT_VERSION} />
          <Row
            label="Last Build"
            value={lastBuild ? `${lastBuild.buildDate.slice(0, 10)} (${lastBuild.status})` : "Never built"}
          />
          <Row
            label="IntuneWin Status"
            value={pkg.intuneWinPath?.trim() ? pkg.intuneWinPath : "Not built"}
          />
        </div>
      </section>
    </div>
  );
}
