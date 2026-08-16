import { useEffect, useRef, useState } from "react";
import { useApp } from "../../store/AppContext";
import type { StepStatus } from "../../types/buildProgress";
import { logButtonClick, showToast } from "../../utils/toast";
import { IntuneResultPanel } from "../../forge/IntuneResultPanel";
import { openPathSafely } from "../../utils/safeOpen";
import { inspectPath } from "../../services/explorer";

function StepIcon({ status }: { status: StepStatus }) {
  switch (status) {
    case "done":
      return <span className="step-icon done">✓</span>;
    case "running":
      return <span className="step-icon running spinner" aria-hidden />;
    case "error":
      return <span className="step-icon error">✕</span>;
    case "warn":
      return <span className="step-icon warn">!</span>;
    default:
      return <span className="step-icon pending">○</span>;
  }
}

function formatEta(seconds: number): string {
  if (seconds <= 0) return "Finishing…";
  if (seconds < 60) return `${seconds} seconds`;
  return `${Math.ceil(seconds / 60)} minutes`;
}

function formatBuildTime(ms: number): string {
  const s = (ms / 1000).toFixed(1);
  return `${s} s`;
}

export interface BuildResultPaths {
  packageFolder: string;
  intuneFolder: string;
  intuneWinFile: string;
  detectionScriptPath: string;
  invokeAppDeployToolkitPath: string;
  readmePath: string;
  documentationPath: string;
  dossierPath: string;
  intuneInstallInfoPath: string;
  readmeIntunePath: string;
}

export function resolveBuildResultPaths(input: {
  projectRootPath?: string;
  packageBuildPath?: string;
  packageFolder?: string;
  intuneFolder?: string;
  intuneWinOutputPath?: string;
  intuneWinFilePath?: string;
  detectionScriptPath?: string;
  invokeAppDeployToolkitPath?: string;
  readmePath?: string;
  documentationPath?: string;
  dossierPath?: string;
  intuneInstallInfoPath?: string;
  readmeIntunePath?: string;
}): BuildResultPaths {
  const packageFolder =
    input.packageFolder?.trim() ||
    input.projectRootPath?.trim() ||
    input.packageBuildPath?.trim() ||
    "";
  const intuneFolder =
    input.intuneFolder?.trim() || input.intuneWinOutputPath?.trim() || "";
  return {
    packageFolder,
    intuneFolder,
    intuneWinFile: input.intuneWinFilePath?.trim() ?? "",
    detectionScriptPath: input.detectionScriptPath?.trim() ?? "",
    invokeAppDeployToolkitPath: input.invokeAppDeployToolkitPath?.trim() ?? "",
    readmePath: input.readmePath?.trim() ?? "",
    documentationPath: input.documentationPath?.trim() ?? input.readmePath?.trim() ?? "",
    dossierPath: input.dossierPath?.trim() ?? "",
    intuneInstallInfoPath: input.intuneInstallInfoPath?.trim() ?? "",
    readmeIntunePath: input.readmeIntunePath?.trim() ?? "",
  };
}

export function BuildProgressModal() {
  const {
    buildProgress,
    closeBuildModal,
    cancelBuildFlow,
    setWizardStep,
    settings,
    buildIntuneWinForCurrent,
    intuneBuilding,
    intuneResult,
    pkg,
    lastExportPath,
    startNewVersion,
    closeDetail,
  } = useApp();
  const hasIntuneUtil = !!settings.intuneWinAppUtilPath?.trim();
  const logRef = useRef<HTMLDivElement>(null);

  const openButtonPath = async (buttonName: string, path: string, type: "folder" | "file") => {
    await openPathSafely(path, type, buttonName);
  };

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [buildProgress.logLines]);

  const { phase, percent, currentMessage, etaSeconds, steps, logLines, result, error } =
    buildProgress;
  const isRunning = phase === "running";
  const isSuccess = phase === "success";
  const isError = phase === "error" || phase === "cancelled";

  const resolved = resolveBuildResultPaths({
    projectRootPath: result?.projectRootPath || result?.deploymentPath,
    packageBuildPath: result?.packageBuildPath || result?.deploymentPath,
    packageFolder: result?.packageFolder || result?.deploymentPath,
    intuneFolder: result?.intuneFolder || result?.intuneWinOutputPath,
    intuneWinOutputPath: result?.intuneWinOutputPath,
    intuneWinFilePath: result?.intuneWinFilePath || pkg.intuneWinPath,
    detectionScriptPath: result?.detectionScriptPath,
    invokeAppDeployToolkitPath: result?.invokeAppDeployToolkitPath,
    readmePath: result?.readmePath,
    documentationPath: result?.documentationPath,
    dossierPath: result?.dossierPath,
    intuneInstallInfoPath: result?.intuneInstallInfoPath,
    readmeIntunePath: result?.readmeIntunePath,
  });
  const installCmdPath = result?.intuneInstallCommandFilePath || "";
  const uninstallCmdPath = result?.intuneUninstallCommandFilePath || "";
  const [verifiedPaths, setVerifiedPaths] = useState({
    packageFolder: false,
    intuneFolder: false,
    documentation: false,
    detection: false,
    invoke: false,
  });

  useEffect(() => {
    if (phase !== "success" || !result) {
      setVerifiedPaths({
        packageFolder: false,
        intuneFolder: false,
        documentation: false,
        detection: false,
        invoke: false,
      });
      return;
    }

    let active = true;
    const verify = async (path: string, type: "file" | "folder") => {
      if (!path.trim()) return false;
      try {
        const inspected = await inspectPath(path);
        if (inspected.reason) return false;
        return type === "file" ? inspected.isFile : inspected.isDirectory;
      } catch {
        return false;
      }
    };

    void (async () => {
      const [packageFolder, intuneFolder, documentation, detection, invoke] =
        await Promise.all([
          verify(resolved.packageFolder, "folder"),
          verify(resolved.intuneFolder, "folder"),
          verify(resolved.documentationPath, "file"),
          verify(resolved.detectionScriptPath, "file"),
          verify(resolved.invokeAppDeployToolkitPath, "file"),
        ]);
      if (active) {
        setVerifiedPaths({
          packageFolder,
          intuneFolder,
          documentation,
          detection,
          invoke,
        });
      }
    })();

    return () => {
      active = false;
    };
  }, [
    phase,
    result,
    resolved.packageFolder,
    resolved.intuneFolder,
    resolved.documentationPath,
    resolved.detectionScriptPath,
    resolved.invokeAppDeployToolkitPath,
  ]);

  const docsReady = verifiedPaths.documentation || Boolean(resolved.documentationPath);
  const detectionReady = verifiedPaths.detection || Boolean(resolved.detectionScriptPath);
  const invokeReady = verifiedPaths.invoke || Boolean(resolved.invokeAppDeployToolkitPath);
  const packageFolderReady = verifiedPaths.packageFolder || Boolean(resolved.packageFolder);
  const intuneFolderReady = verifiedPaths.intuneFolder || Boolean(resolved.intuneFolder);

  if (!buildProgress.isOpen) return null;

  return (
    <div className="build-modal-backdrop" role="dialog" aria-modal="true">
      <div className="build-modal">
        {isRunning && (
          <>
            <header className="build-modal-header">
              <h2>Building PSADT v4 Package</h2>
              <p className="muted">Please wait while the package is created…</p>
            </header>

            <div className="progress-section">
              <div className="progress-bar-track">
                <div
                  className="progress-bar-fill"
                  style={{ width: `${percent}%` }}
                />
              </div>
              <div className="progress-meta">
                <span className="progress-percent">{percent}%</span>
                <span className="progress-eta">
                  Estimated time remaining: {formatEta(etaSeconds)}
                </span>
              </div>
              <p className="current-step-message">{currentMessage}</p>
            </div>

            <div className="build-modal-grid">
              <div className="step-list-panel">
                <h3>Build Steps</h3>
                <ul className="pipeline-step-list">
                  {steps.map((step) => (
                    <li
                      key={step.id}
                      className={`pipeline-step ${step.status}`}
                    >
                      <StepIcon status={step.status} />
                      <span>{step.label}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="log-panel">
                <h3>Build Log</h3>
                <div className="build-terminal" ref={logRef}>
                  {logLines.length === 0 && (
                    <span className="muted">Waiting for log output…</span>
                  )}
                  {logLines.map((line, i) => (
                    <div key={`${i}-${line}`} className="terminal-line">
                      {line}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <footer className="build-modal-footer">
              <button
                type="button"
                className="btn btn-ghost danger"
                onClick={() => {
                  logButtonClick("Cancel build");
                  void cancelBuildFlow();
                }}
              >
                Cancel Build
              </button>
            </footer>
          </>
        )}

        {isSuccess && result && (
          <div className="build-result success">
            <div className="result-icon success">✓</div>
            <h2>Package built successfully</h2>

            <ul className="build-artifact-list">
              <li className="ready">
                <span className="step-icon done">✓</span> PSADT Package Ready
              </li>
              <li className={detectionReady ? "ready" : "pending"}>
                <span className={`step-icon ${detectionReady ? "done" : "pending"}`}>
                  {detectionReady ? "✓" : "○"}
                </span>{" "}
                {detectionReady ? "Detection Script Ready" : "Detection Script Missing"}
              </li>
              <li className={docsReady ? "ready" : "pending"}>
                <span className={`step-icon ${docsReady ? "done" : "pending"}`}>
                  {docsReady ? "✓" : "○"}
                </span>{" "}
                {docsReady ? "README Ready" : "README Missing"}
              </li>
              <li className={intuneResult?.success ? "ready" : "pending"}>
                <span className={`step-icon ${intuneResult?.success ? "done" : "pending"}`}>
                  {intuneResult?.success ? "✓" : "○"}
                </span>{" "}
                {intuneResult?.success ? "IntuneWin Ready" : "IntuneWin not built yet"}
              </li>
            </ul>

            <dl className="result-dl">
              <dt>Application Name</dt>
              <dd>{result.packageName}</dd>
              <dt>Version</dt>
              <dd>{result.version}</dd>
              <dt>Output Folder</dt>
              <dd className="mono">{result.deploymentPath}</dd>
              <dt>Project folder</dt>
              <dd className="mono">{resolved.packageFolder || "Not available"}</dd>
              <dt>Intune folder</dt>
              <dd className="mono">{resolved.intuneFolder || "Not built yet"}</dd>
              <dt>IntuneWin file</dt>
              <dd className="mono">{resolved.intuneWinFile || "Not built yet"}</dd>
              <dt>Detection script</dt>
              <dd className="mono">{resolved.detectionScriptPath || "Not available"}</dd>
              <dt>Documentation</dt>
              <dd className="mono">{resolved.documentationPath || "Not generated"}</dd>
              <dt>README_Intune</dt>
              <dd className="mono">{resolved.readmeIntunePath || "Not available"}</dd>
              <dt>Intune instructions</dt>
              <dd className="mono">{resolved.intuneInstallInfoPath || "Not generated"}</dd>
              <dt>Install command file</dt>
              <dd className="mono">{installCmdPath || "Not available"}</dd>
              <dt>Uninstall command file</dt>
              <dd className="mono">{uninstallCmdPath || "Not available"}</dd>
              <dt>Client Log Path</dt>
              <dd className="mono">{result.clientLogPath}</dd>
              <dt>Build Time</dt>
              <dd>{formatBuildTime(result.buildTimeMs)}</dd>
              <dt>Detection Method</dt>
              <dd>{result.detectionType}</dd>
              <dt>PSADT Version</dt>
              <dd>{result.psadtVersion}</dd>
            </dl>

            <div className="result-actions">
              <button
                type="button"
                className="btn btn-primary"
                disabled={!packageFolderReady}
                title={packageFolderReady ? undefined : "Package folder path is not available."}
                onClick={() => void openButtonPath("Open Package Folder", resolved.packageFolder, "folder")}
              >
                Open Package Folder
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={!intuneFolderReady}
                title={intuneFolderReady ? undefined : "IntuneWin folder has not been created yet."}
                onClick={() =>
                  void openButtonPath("Open Intune Folder", resolved.intuneFolder, "folder")
                }
              >
                Open Intune Folder
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={!docsReady}
                title={docsReady ? undefined : "README.md was not generated in the package output."}
                onClick={() =>
                  void openButtonPath("Open Documentation", resolved.documentationPath, "file")
                }
              >
                Open Documentation
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={!invokeReady}
                title={
                  invokeReady ? undefined : "Invoke-AppDeployToolkit.ps1 was not found in the package output."
                }
                onClick={() =>
                  void openButtonPath(
                    "Open Invoke-AppDeployToolkit.ps1",
                    resolved.invokeAppDeployToolkitPath,
                    "file",
                  )
                }
              >
                Open Invoke-AppDeployToolkit.ps1
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={!detectionReady}
                title={
                  detectionReady
                    ? undefined
                    : "SupportFiles\\Detection.ps1 was not generated in the package output."
                }
                onClick={() =>
                  void openButtonPath(
                    "Open Detection Script",
                    resolved.detectionScriptPath,
                    "file",
                  )
                }
              >
                Open Detection Script
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() =>
                  void navigator.clipboard.writeText(
                    "%SystemRoot%\\sysnative\\WindowsPowerShell\\v1.0\\powershell.exe -ExecutionPolicy Bypass -File .\\Invoke-AppDeployToolkit.ps1 -DeploymentType Install -DeployMode Silent",
                  )
                }
              >
                Copy install command
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() =>
                  void navigator.clipboard.writeText(
                    "%SystemRoot%\\sysnative\\WindowsPowerShell\\v1.0\\powershell.exe -ExecutionPolicy Bypass -File .\\Invoke-AppDeployToolkit.ps1 -DeploymentType Uninstall -DeployMode Silent",
                  )
                }
              >
                Copy uninstall command
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() =>
                  void navigator.clipboard.writeText(resolved.intuneWinFile)
                }
              >
                Copy IntuneWin Path
              </button>
              <button
                type="button"
                className="btn btn-build"
                disabled={intuneBuilding}
                onClick={() => {
                  logButtonClick("Build IntuneWin");
                  if (!hasIntuneUtil) {
                    showToast(
                      "IntuneWinAppUtil.exe is not configured. Select the tool in Settings.",
                      "warn",
                    );
                    return;
                  }
                  void buildIntuneWinForCurrent();
                }}
                title={
                  hasIntuneUtil
                    ? "Creates .intunewin in the package IntuneWin folder"
                    : "IntuneWinAppUtil.exe is not configured. Select the tool in Settings."
                }
              >
                {intuneBuilding ? "Building IntuneWin…" : "Build IntuneWin"}
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  logButtonClick("Create New Version");
                  closeBuildModal();
                  closeDetail();
                  void startNewVersion({
                    id: pkg.id,
                    applicationName: pkg.metadata.applicationName,
                    publisher: pkg.metadata.publisher,
                    currentVersion: pkg.metadata.version,
                    previousVersions: [],
                    productCode: pkg.msiMetadata?.productCode ?? "",
                    upgradeCode: pkg.msiMetadata?.upgradeCode ?? "",
                    sourceInstallerPath: pkg.sourceFiles[0]?.path ?? "",
                    outputPath: result.deploymentPath,
                    lastBuildDate: "",
                    lastBuildStatus: "",
                    detectionMethod: result.detectionType,
                    iconPath: pkg.portalIcon.path ?? "",
                    description: pkg.metadata.description,
                    packageProjectPath: pkg.projectPath ?? "",
                    repositoryTag: pkg.repositoryTag ?? "",
                    installerType: pkg.packageMode,
                    intuneWinPath: pkg.intuneWinPath ?? "",
                    lastBuildDurationMs: 0,
                  });
                }}
              >
                Create New Version
              </button>
            </div>
            {!hasIntuneUtil && (
              <p className="muted intune-hint">
                IntuneWinAppUtil.exe is not configured. Select the tool in Settings to enable
                IntuneWin builds.
              </p>
            )}
            {intuneResult && (
              <div className="intune-result-wrap">
                <IntuneResultPanel
                  result={intuneResult}
                  packageFolder={pkg.lastExportPath ?? lastExportPath ?? result.deploymentPath}
                />
              </div>
            )}
            <button type="button" className="btn btn-ghost close-result" onClick={closeBuildModal}>
              Close
            </button>
          </div>
        )}

        {isError && error && (
          <div className="build-result error">
            <div className="result-icon error">✕</div>
            <h2>Build failed</h2>
            <p className="error-step">
              Step: <strong>{error.stepLabel}</strong>
            </p>
            <p className="error-message">{error.message}</p>
            <div className="recommend-box">
              <strong>Recommended action</strong>
              <p>{error.recommendation}</p>
            </div>
            <div className="log-panel compact">
              <h3>Log</h3>
              <div className="build-terminal small">
                {logLines.slice(-20).map((line, i) => (
                  <div key={i} className="terminal-line">
                    {line}
                  </div>
                ))}
              </div>
            </div>
            <div className="result-actions">
              <button type="button" className="btn btn-primary" onClick={closeBuildModal}>
                Close and fix
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setWizardStep("appInfo")}
              >
                Go to settings
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
