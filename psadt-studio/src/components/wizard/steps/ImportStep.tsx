import { open } from "@tauri-apps/plugin-dialog";
import { useMemo, useState } from "react";
import { useApp } from "../../../store/AppContext";
import { FileDropZone } from "../FileDropZone";
import { logButtonClick, showToast } from "../../../utils/toast";
import { analyzePackage } from "../../../core/installerAnalysis";

export function ImportStep() {
  const {
    pkg,
    settings,
    importMsiFromPath,
    importExeFromPath,
    applyRecommendations,
    startAnalyzeInstaller,
  } = useApp();
  const [loading, setLoading] = useState(false);
  const analysis = useMemo(
    () =>
      pkg.sourceFiles.length > 0
        ? analyzePackage(pkg, settings.companyName)
        : null,
    [pkg, settings.companyName],
  );

  const handlePaths = async (paths: string[]) => {
    const path = paths[0];
    if (!path) return;
    setLoading(true);
    showToast(`Importerar ${path.split(/[/\\]/).pop() ?? path}…`);
    try {
      const lower = path.toLowerCase();
      if (lower.endsWith(".msi") || lower.endsWith(".msp")) {
        await importMsiFromPath(path);
        showToast("MSI importerad.", "success");
      } else if (lower.endsWith(".exe")) {
        await importExeFromPath(path);
        showToast("EXE importerad.", "success");
      } else {
        showToast("Endast MSI, MSP eller EXE stöds här.", "warn");
      }
    } catch (err) {
      showToast(String(err), "error");
    } finally {
      setLoading(false);
    }
  };

  const browse = async () => {
    logButtonClick("Import — Bläddra");
    const selected = await open({
      multiple: false,
      filters: [
        {
          name: "Installation",
          extensions: ["msi", "msp", "exe"],
        },
      ],
    });
    if (selected && typeof selected === "string") {
      await handlePaths([selected]);
    }
  };

  const hasFile = pkg.sourceFiles.length > 0;

  return (
    <div className="wizard-step">
      <h2>Importera app</h2>
      <p className="lead">
        {pkg.packageMode === "msi"
          ? "Lägg MSI-filen här — vi läser metadata via Windows Installer."
          : "Lägg installationsfilen (EXE) här."}
      </p>

      <FileDropZone
        label={loading ? "Analyserar..." : "Släpp MSI / EXE här"}
        hint="ProductName, version, ProductCode och mera läses automatiskt för MSI"
        onFiles={(p) => void handlePaths(p)}
      >
        <button type="button" className="btn btn-primary" onClick={() => void browse()}>
          Bläddra
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={startAnalyzeInstaller}
        >
          Analyze installer…
        </button>
      </FileDropZone>

      {pkg.msiMetadata && (
        <div className="found-box">
          <h3>Vi hittade detta i MSI-filen</h3>
          <dl className="meta-dl">
            <dt>ProductName</dt>
            <dd>{pkg.msiMetadata.productName || "—"}</dd>
            <dt>ProductVersion</dt>
            <dd>{pkg.msiMetadata.productVersion || "—"}</dd>
            <dt>Manufacturer</dt>
            <dd>{pkg.msiMetadata.manufacturer || "—"}</dd>
            <dt>ProductCode</dt>
            <dd className="mono">{pkg.msiMetadata.productCode || "—"}</dd>
            <dt>UpgradeCode</dt>
            <dd className="mono">{pkg.msiMetadata.upgradeCode || "—"}</dd>
            <dt>Fil</dt>
            <dd>{pkg.msiMetadata.fileName}</dd>
          </dl>
        </div>
      )}

      {hasFile && !pkg.msiMetadata && (
        <div className="found-box">
          <h3>Importerad fil</h3>
          <ul>
            {pkg.sourceFiles.map((f) => (
              <li key={f.id}>
                {f.fileName} <span className="badge">{f.kind}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {analysis && (
        <div className="found-box analysis-report">
          <h3>Analyze installer — vi hittade detta</h3>
          <span className={`analysis-confidence ${analysis.confidence.toLowerCase()}`}>
            Confidence: {analysis.confidence}
          </span>
          <div className="button-row" style={{ marginBottom: "0.75rem" }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                logButtonClick("Använd rekommendationer");
                applyRecommendations();
              }}
            >
              Använd rekommendationer
            </button>
            <span className="muted small">
              Fyller install/uninstall, detection, registry och silent switch
            </span>
          </div>
          <dl>
            <dt>Installer type</dt>
            <dd>{analysis.installerType}</dd>
            <dt>Silent switch</dt>
            <dd>
              {analysis.silentSwitch?.switches
                ? `${analysis.silentSwitch.switches} (${analysis.silentSwitch.framework})`
                : "Ej verifierad"}
            </dd>
            {analysis.silentSwitchAnalysis && (
              <>
                <dt>Silent Switch Analysis</dt>
                <dd>
                  Detected: {analysis.silentSwitchAnalysis.detected}
                  <br />
                  Suggested: {analysis.silentSwitchAnalysis.suggested}
                  <br />
                  Verified via: {analysis.silentSwitchAnalysis.verifiedVia}
                  <br />
                  Confidence: {analysis.silentSwitchAnalysis.confidencePercent}% (
                  {analysis.silentSwitchAnalysis.level})
                </dd>
              </>
            )}
            <dt>Detection</dt>
            <dd>{analysis.detectionSummary}</dd>
            <dt>Install</dt>
            <dd className="mono small">{analysis.installPreview}</dd>
            <dt>Uninstall</dt>
            <dd className="mono small">{analysis.uninstallPreview}</dd>
            <dt>Notes</dt>
            <dd>{analysis.knownNotes}</dd>
          </dl>
        </div>
      )}

    </div>
  );
}
