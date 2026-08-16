import { useMemo, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { useApp } from "../../store/AppContext";
import { Icon } from "../Icon";
import { FileDropZone } from "../../components/wizard/FileDropZone";
import { ArgumentsTab } from "../detail/ArgumentsTab";
import { DetectionPage } from "../../pages/DetectionPage";
import { analyzePackage } from "../../core/installerAnalysis";
import { buildCommandPreview } from "../../core/commandPreview";
import { showToast } from "../../utils/toast";
import { GuidedIntakeStep } from "./GuidedIntakeStep";

const STEPS = [
  "Select File",
  "Analyze Installer",
  "Intake",
  "Arguments",
  "Detection",
  "Output & Repository",
  "Review & Build",
];

export function ForgeWizard() {
  const {
    pkg,
    settings,
    importMsiFromPath,
    importExeFromPath,
    applyRecommendations,
    updatePackage,
    runBuild,
    buildIntuneWinForCurrent,
    setSection,
    openCurrentPackageDetail,
    closeDetail,
    startAutoPackage,
  } = useApp();

  const [step, setStep] = useState(0);
  const [loadingFile, setLoadingFile] = useState(false);
  const [buildIntune, setBuildIntune] = useState(false);
  const [built, setBuilt] = useState(false);

  const hasFile = pkg.sourceFiles.length > 0;
  const report = useMemo(
    () => (hasFile ? analyzePackage(pkg, settings.companyName) : null),
    [pkg, settings.companyName, hasFile],
  );
  const preview = useMemo(
    () => (hasFile ? buildCommandPreview(pkg) : null),
    [pkg, hasFile],
  );

  const handleFile = async (path: string) => {
    const lower = path.toLowerCase();
    setLoadingFile(true);
    try {
      if (lower.endsWith(".msi") || lower.endsWith(".msp")) {
        await importMsiFromPath(path);
      } else if (lower.endsWith(".exe")) {
        await importExeFromPath(path);
      } else {
        showToast("Select an MSI or EXE file.", "warn");
        return;
      }
      setStep(1);
    } catch (err) {
      showToast(String(err), "error");
    } finally {
      setLoadingFile(false);
    }
  };

  const pickFile = async () => {
    const selected = await open({
      multiple: false,
      filters: [{ name: "Installer", extensions: ["msi", "msp", "exe"] }],
    });
    if (selected && typeof selected === "string") {
      await handleFile(selected);
    }
  };

  const doBuild = async () => {
    try {
      await runBuild();
      setBuilt(true);
    } catch (err) {
      showToast(String(err), "error");
    }
  };

  const canNext = step === 0 ? hasFile : true;
  const isLast = step === STEPS.length - 1;

  const goNext = () => {
    if (isLast) return;
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const goBack = () => setStep((s) => Math.max(0, s - 1));

  return (
    <div className="forge-wizard">
      <div className="sticky-actionbar fw-actionbar">
        <button type="button" className="btn btn-ghost" onClick={() => { closeDetail(); setSection("library"); }}>
          ← Back
        </button>
        <div className="fw-actionbar-title">
          <h2>New Package</h2>
          <p className="muted">Step {step + 1} of {STEPS.length}: {STEPS[step]}</p>
        </div>
        <div className="fw-actionbar-actions">
          <button type="button" className="btn btn-secondary" disabled={step === 0} onClick={goBack}>
            Back
          </button>
          {!isLast && (
            <button type="button" className="btn btn-primary" disabled={!canNext} onClick={goNext}>
              Next
            </button>
          )}
          {isLast && !built && (
            <button type="button" className="btn btn-build" onClick={() => void doBuild()}>
              <Icon name="build" size={16} /> Build
            </button>
          )}
          {isLast && built && buildIntune && (
            <button type="button" className="btn btn-build" onClick={() => void buildIntuneWinForCurrent()}>
              <Icon name="cloud" size={16} /> Build IntuneWin
            </button>
          )}
          {isLast && built && (
            <button type="button" className="btn btn-primary" onClick={openCurrentPackageDetail}>
              Open Package
            </button>
          )}
        </div>
      </div>

      <nav className="fw-stepper">
        {STEPS.map((label, idx) => (
          <button
            key={label}
            type="button"
            className={`fw-step ${idx === step ? "current" : idx < step ? "done" : "upcoming"}`}
            onClick={() => { if (idx <= step) setStep(idx); }}
            disabled={idx > step}
          >
            <span className="fw-step-num">{idx < step ? "✓" : idx + 1}</span>
            <span className="fw-step-label">{label}</span>
          </button>
        ))}
      </nav>

      <div className="fw-body">
        {step === 0 && (
          <section className="panel">
            <h3>Select or drag an MSI/EXE</h3>
            <FileDropZone
              label={loadingFile ? "Reading file…" : "Drop an MSI or EXE file here"}
              hint="or use Browse below"
              onFiles={(paths) => paths[0] && void handleFile(paths[0])}
            >
              <button type="button" className="btn btn-primary" onClick={() => void pickFile()}>
                Browse…
              </button>
            </FileDropZone>
            {hasFile && (
              <div className="alert ok">
                Selected file: <strong>{pkg.sourceFiles[0].fileName}</strong>
              </div>
            )}
            <div className="fw-autopackage-hint">
              <span className="muted">
                Want a hands-off package? Auto-Package analyzes, configures detection, registry
                tracking, arguments and documentation, then builds it for you.
              </span>
              <button type="button" className="btn btn-secondary" onClick={() => void startAutoPackage()}>
                <Icon name="bolt" size={16} /> Auto-Package (Autonomous)
              </button>
            </div>
          </section>
        )}

        {step === 1 && (
          <section className="panel">
            <h3>Analyze Installer</h3>
            {!report ? (
              <p className="muted">Select a file first.</p>
            ) : (
              <>
                <div className="ov-grid">
                  <AnalyzeRow label="Application Name" value={pkg.metadata.applicationName} />
                  <AnalyzeRow label="Version" value={pkg.metadata.version} />
                  <AnalyzeRow label="Publisher" value={pkg.metadata.publisher} />
                  <AnalyzeRow label="Installer Type" value={report.installerType} />
                  <AnalyzeRow
                    label="Silent Switches"
                    value={`${report.silentSwitch?.switches ?? "—"} (${report.confidence})`}
                  />
                  <AnalyzeRow label="Uninstall Method" value={report.uninstallPreview} />
                  <AnalyzeRow label="Detection Method" value={report.detectionSummary} />
                  <AnalyzeRow
                    label="Company Portal Icon"
                    value={pkg.portalIcon.path ? "Found" : "Configure on Company Portal Icon tab after build"}
                  />
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    applyRecommendations();
                    showToast("Recommendations applied.", "success");
                  }}
                >
                  <Icon name="check" size={14} /> Use Recommendations
                </button>
              </>
            )}
          </section>
        )}

        {step === 2 && <GuidedIntakeStep report={report} />}

        {step === 3 && <ArgumentsTab />}

        {step === 4 && (
          <section>
            <div className="alert ok">Registry Tracking is the default Detection Method.</div>
            <DetectionPage />
          </section>
        )}

        {step === 5 && (
          <section className="panel">
            <h3>Output & Repository</h3>
            <div className="form-grid">
              <label className="form-field">
                <span>Repository Tag</span>
                <input
                  type="text"
                  value={pkg.repositoryTag}
                  placeholder="e.g. 7zip, notepadplusplus"
                  onChange={(e) =>
                    updatePackage((p) => ({ ...p, repositoryTag: e.target.value }))
                  }
                />
              </label>
              <label className="form-field">
                <span>Output Folder</span>
                <input
                  type="text"
                  value={pkg.metadata.outputFolder}
                  placeholder="D:\Packages\..."
                  onChange={(e) =>
                    updatePackage((p) => ({
                      ...p,
                      metadata: { ...p.metadata, outputFolder: e.target.value },
                    }))
                  }
                />
              </label>
            </div>
            <label className="form-field checkbox">
              <input type="checkbox" checked readOnly />
              <span>Build PSADT package</span>
            </label>
            <label className="form-field checkbox">
              <input
                type="checkbox"
                checked={buildIntune}
                onChange={(e) => setBuildIntune(e.target.checked)}
              />
              <span>Build IntuneWin after PSADT build (requires IntuneWinAppUtil.exe in Settings)</span>
            </label>
          </section>
        )}

        {step === 6 && (
          <section className="panel">
            <h3>Review & Build</h3>
            <div className="ov-grid">
              <AnalyzeRow label="Application" value={`${pkg.metadata.applicationName} v${pkg.metadata.version}`} />
              <AnalyzeRow label="Publisher" value={pkg.metadata.publisher} />
              <AnalyzeRow label="Repository Tag" value={pkg.repositoryTag} />
              <AnalyzeRow label="Output Folder" value={pkg.metadata.outputFolder} />
            </div>
            {preview && (
              <>
                <h4 className="cmd-section-title">Deployment Commands</h4>
                <div className="ov-grid">
                  <AnalyzeRow label="Install" value={preview.deploymentInstall} />
                  <AnalyzeRow label="Uninstall" value={preview.deploymentUninstall} />
                </div>
                <h4 className="cmd-section-title">Generated PSADT Actions</h4>
                <div className="ov-grid">
                  <AnalyzeRow label="Install" value={preview.psadtInstall} />
                  <AnalyzeRow label="Uninstall" value={preview.psadtUninstall} />
                  {preview.psadtRepair !== "Not enabled" && (
                    <AnalyzeRow label="Repair" value={preview.psadtRepair} />
                  )}
                </div>
              </>
            )}
            {built && (
              <div className="alert ok">
                Package built successfully. Use the action bar above to build IntuneWin or open the package.
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

function AnalyzeRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="ov-row">
      <span className="ov-label">{label}</span>
      <span className="ov-value">{value || "—"}</span>
    </div>
  );
}
