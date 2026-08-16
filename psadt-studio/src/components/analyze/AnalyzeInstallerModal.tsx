import { useState } from "react";
import { useApp } from "../../store/AppContext";
import type { InstallerAnalysisReport } from "../../core/installerAnalysis";
import type { PsadtStudioPackage } from "../../types/package";
import { wingetLookup } from "../../services/tauriClient";
import type { WingetPackage } from "../../services/tauriClient";
import { matchKnownPackage } from "../../core/knowledgeBase";
import { openInExplorer } from "../../services/explorer";
import { showToast } from "../../utils/toast";

function WingetLookupSection({ pkg }: { pkg: PsadtStudioPackage }) {
  const [winget, setWinget] = useState<WingetPackage | null>(null);
  const [loading, setLoading] = useState(false);
  const known = matchKnownPackage(pkg);

  const run = async () => {
    setLoading(true);
    try {
      const res = await wingetLookup(
        pkg.metadata.applicationName || known?.name || "",
        pkg.metadata.publisher,
      );
      setWinget(res);
      if (!res.found) showToast(res.message || "No Winget match.", "warn");
    } catch (e) {
      showToast(String(e), "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="found-box winget-box">
      <div className="winget-head">
        <h3>Winget</h3>
        <button type="button" className="btn btn-secondary" disabled={loading} onClick={() => void run()}>
          {loading ? "Searching…" : "Search Winget"}
        </button>
      </div>
      {known && (
        <p className="muted">
          Known Package Found: <strong>{known.name}</strong> — best practices available in the
          Packaging Advisor.
        </p>
      )}
      {winget?.found && (
        <>
          <span className="analysis-confidence high">
            Source: Winget · Confidence: {winget.confidencePercent}%
          </span>
          <dl className="analyze-modal-dl">
            <dt>Package Identifier</dt>
            <dd className="mono small">{winget.packageIdentifier}</dd>
            <dt>Publisher</dt>
            <dd>{winget.publisher || "—"}</dd>
            <dt>Version</dt>
            <dd>{winget.version || "—"}</dd>
            <dt>Homepage</dt>
            <dd className="mono small">{winget.homepage || "—"}</dd>
          </dl>
          {winget.homepage && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => void openInExplorer(winget.homepage).catch(() => {})}
            >
              View Winget Package
            </button>
          )}
        </>
      )}
      {winget && !winget.found && <p className="muted">{winget.message}</p>}
    </div>
  );
}

function verificationBadge(level: string): { label: string; cls: string } {
  const l = level.toLowerCase();
  if (l.includes("verified") && !l.includes("un")) return { label: "Verified", cls: "verified" };
  if (l.includes("likely")) return { label: "Likely Correct", cls: "likely" };
  return { label: "Unverified", cls: "unverified" };
}

function AnalysisReportView({ report }: { report: InstallerAnalysisReport }) {
  const sw = report.silentSwitchAnalysis;
  const badge = sw ? verificationBadge(sw.level) : null;
  return (
    <>
      <span className={`analysis-confidence ${report.confidence.toLowerCase()}`}>
        Confidence: {report.confidence}
      </span>
      <dl className="analyze-modal-dl">
        <dt>Installer Type</dt>
        <dd>{report.installerType}</dd>
        <dt>Publisher</dt>
        <dd>{report.publisher || "—"}</dd>
        <dt>Version</dt>
        <dd>{report.version || "—"}</dd>
        <dt>ProductCode</dt>
        <dd className="mono small">{report.productCode || "—"}</dd>
        <dt>UpgradeCode</dt>
        <dd className="mono small">{report.upgradeCode || "—"}</dd>
        <dt>Silent Switch</dt>
        <dd>
          {report.silentSwitch?.switches
            ? `${report.silentSwitch.switches} (${report.silentSwitch.framework})`
            : "Not verified"}
        </dd>
        {sw && badge && (
          <>
            <dt>Silent Switch Verification</dt>
            <dd>
              <span className={`verify-badge ${badge.cls}`}>{badge.label}</span>{" "}
              {sw.detected} → {sw.suggested}
              <br />
              <span className="muted">
                Source: {sw.verifiedVia} — Confidence {sw.confidencePercent}%
              </span>
            </dd>
          </>
        )}
        <dt>Uninstall Method</dt>
        <dd>{report.uninstallMethod}</dd>
        <dt>Detection Method</dt>
        <dd>{report.detectionSummary}</dd>
        <dt>Restart Behavior</dt>
        <dd>{report.restartBehavior}</dd>
        <dt>Possible Prerequisites</dt>
        <dd>{report.possiblePrerequisites}</dd>
        <dt>Install Command</dt>
        <dd className="mono small">{report.installPreview || "—"}</dd>
        <dt>Uninstall Command</dt>
        <dd className="mono small">{report.uninstallPreview || "—"}</dd>
        <dt>Known Vendor Notes</dt>
        <dd>{report.knownNotes}</dd>
      </dl>
    </>
  );
}

function PackageSummary({ pkg, fileName }: { pkg: PsadtStudioPackage; fileName: string }) {
  return (
    <div className="analyze-summary">
      <strong>{pkg.metadata.applicationName || fileName}</strong>
      <span className="muted">
        v{pkg.metadata.version || "—"} · {pkg.metadata.publisher || "Unknown publisher"}
      </span>
      {pkg.msiMetadata?.productCode && (
        <span className="mono small muted">ProductCode: {pkg.msiMetadata.productCode}</span>
      )}
    </div>
  );
}

export function AnalyzeInstallerModal() {
  const {
    analyzeInstaller,
    closeAnalyzeInstaller,
    commitAnalyzeInstaller,
  } = useApp();

  if (!analyzeInstaller.visible) return null;

  const { loading, error, pkg, report, fileName } = analyzeInstaller;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="analyze-installer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) closeAnalyzeInstaller();
      }}
    >
      <div className="modal analyze-modal">
        <h2 id="analyze-installer-title">Analyze Installer</h2>
        <p className="lead">
          Choose an MSI or EXE. DeployCenter reads metadata, verifies silent switches and shows
          recommended PSADT commands — without creating a package until you confirm.
        </p>

        {loading && (
          <div className="analyze-loading">
            <span className="btn-spinner" aria-hidden />
            Analyzing installer…
          </div>
        )}

        {error && !loading && (
          <div className="build-alert error">
            <strong>Analysis failed</strong>
            <p className="build-message">{error}</p>
            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={closeAnalyzeInstaller}>
                Close
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void analyzeInstaller.pickFile()}
              >
                Choose another file
              </button>
            </div>
          </div>
        )}

        {pkg && report && !loading && !error && (
          <>
            <PackageSummary pkg={pkg} fileName={fileName ?? ""} />
            <div className="found-box analysis-report">
              <h3>Analysis Result</h3>
              <AnalysisReportView report={report} />
            </div>
            <WingetLookupSection pkg={pkg} />
            <div className="modal-actions analyze-modal-actions">
              <button type="button" className="btn btn-ghost" onClick={closeAnalyzeInstaller}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => commitAnalyzeInstaller(false)}
              >
                Create Package (no recommendations)
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => commitAnalyzeInstaller(true)}
              >
                Create Package + Recommendations
              </button>
            </div>
          </>
        )}

        {!loading && !error && !pkg && (
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={closeAnalyzeInstaller}>
              Close
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void analyzeInstaller.pickFile()}
            >
              Choose MSI / EXE…
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
