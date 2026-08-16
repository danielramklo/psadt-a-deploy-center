import { useMemo, useState } from "react";
import { useApp } from "../../store/AppContext";
import { buildAdvisorResult, applyAdvisorRecommendations } from "../../core/packagingAdvisor";
import { computeReadyScore, readyLevelClass } from "../../core/readyScore";
import { wingetLookup } from "../../services/tauriClient";
import type { WingetPackage } from "../../services/tauriClient";
import { showToast } from "../../utils/toast";
import { openInExplorer } from "../../services/explorer";
import { compareVersions } from "../../core/diff";
import { researchVendorDocs } from "../../core/vendorDocs";

function ConfidencePill({ value }: { value: number }) {
  const cls = value >= 90 ? "ok" : value >= 70 ? "warn" : "err";
  return <span className={`status-pill ${cls}`}>Confidence {value}%</span>;
}

export function AdvisorTab() {
  const { pkg, updatePackage, library, startNewVersion } = useApp();
  const advisor = useMemo(() => buildAdvisorResult(pkg), [pkg]);
  const score = useMemo(() => computeReadyScore(pkg), [pkg]);
  const vendorDocs = useMemo(() => researchVendorDocs(pkg), [pkg]);

  const [winget, setWinget] = useState<WingetPackage | null>(null);
  const [wingetLoading, setWingetLoading] = useState(false);

  const installedVersion = pkg.metadata.version?.trim() ?? "";
  const updateAvailable =
    winget?.found &&
    !!winget.version &&
    !!installedVersion &&
    compareVersions(winget.version, installedVersion) > 0;

  const runWinget = async () => {
    setWingetLoading(true);
    try {
      const res = await wingetLookup(
        pkg.metadata.applicationName || advisor.knownPackage?.name || "",
        pkg.metadata.publisher,
      );
      setWinget(res);
      if (!res.found) showToast(res.message || "No Winget match.", "warn");
    } catch (e) {
      showToast(String(e), "error");
    } finally {
      setWingetLoading(false);
    }
  };

  const importWinget = () => {
    if (!winget?.found) return;
    const w = winget;
    updatePackage((p) => ({
      ...p,
      metadata: {
        ...p.metadata,
        publisher: w.publisher || p.metadata.publisher,
        version: w.version || p.metadata.version,
      },
    }));
    showToast("Winget metadata imported.", "success");
  };

  const applyRecommendations = () => {
    updatePackage((p) => applyAdvisorRecommendations(p, advisor));
    showToast("Recommendations applied. Review Arguments and Detection.", "success");
  };

  const createUpdatedPackage = () => {
    const entry = library.find((e) => e.id === pkg.id);
    if (!entry) {
      showToast("Save the package to the library first, then create an update.", "warn");
      return;
    }
    void startNewVersion(entry);
  };

  return (
    <div className="advisor-tab">
      <section className="panel advisor-score">
        <div className="advisor-score-head">
          <div>
            <h2>Intune Ready Score</h2>
            <p className="muted">Quality assessment for Intune / SCCM deployment.</p>
          </div>
          <div className="advisor-score-badge">
            <span className="advisor-score-number">{score.score}</span>
            <span className="advisor-score-max">/100</span>
            <span className={`status-pill ${readyLevelClass(score.level)}`}>{score.level}</span>
          </div>
        </div>
        <ul className="advisor-check-list">
          {score.checks.map((c) => (
            <li key={c.id} className={c.passed ? "passed" : "failed"}>
              <span className="check-icon">{c.passed ? "✓" : "○"}</span>
              <span className="check-label">{c.label}</span>
              {!c.passed && <span className="muted check-hint">{c.hint}</span>}
            </li>
          ))}
        </ul>
      </section>

      <section className="panel advisor-recommend">
        <div className="advisor-recommend-head">
          <div>
            <h2>Packaging Advisor</h2>
            <p className="muted">
              Source: {advisor.source} · <ConfidencePill value={advisor.confidence} />
            </p>
          </div>
          <button type="button" className="btn btn-primary" onClick={applyRecommendations}>
            Apply Recommendations
          </button>
        </div>

        {advisor.knownPackage && (
          <div className="found-box">
            <strong>Known Package Found: {advisor.knownPackage.name}</strong>
            <p className="muted">Best-practice packaging data from the community knowledge base.</p>
          </div>
        )}

        <dl className="analyze-modal-dl">
          <dt>Recommended Installer Type</dt>
          <dd>{advisor.installerType}</dd>
          <dt>Recommended Install Action</dt>
          <dd className="mono small">{advisor.installAction}</dd>
          <dt>Recommended Install Arguments</dt>
          <dd className="mono small">{advisor.installArguments}</dd>
          <dt>Recommended Detection</dt>
          <dd>{advisor.detection.method}</dd>
          <dt>Recommended Intune Detection</dt>
          <dd>{advisor.detection.intuneMethod}</dd>
          <dt>Detection Reasoning</dt>
          <dd className="muted">{advisor.detection.reasoning}</dd>
          <dt>Recommended Registry Tracking</dt>
          <dd>{advisor.registryTracking}</dd>
          <dt>Known Reboot Behaviour</dt>
          <dd>{advisor.rebootBehaviour}</dd>
          <dt>Known Requirements</dt>
          <dd>{advisor.requirements.join(", ") || "—"}</dd>
          {advisor.prerequisites.length > 0 && (
            <>
              <dt>Prerequisites</dt>
              <dd>{advisor.prerequisites.join(", ")}</dd>
            </>
          )}
        </dl>

        {advisor.knownIssues.length > 0 && (
          <div className="advisor-issues">
            <strong>Known Issues</strong>
            <ul>
              {advisor.knownIssues.map((k, i) => (
                <li key={i}>{k}</li>
              ))}
            </ul>
          </div>
        )}

        {advisor.docUrl && (
          <p className="muted">
            Official deployment documentation found.{" "}
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => void openInExplorer(advisor.docUrl!).catch(() => {})}
            >
              Open documentation
            </button>
          </p>
        )}
      </section>

      <section className="panel advisor-vendordocs">
        <h2>Vendor Documentation Research</h2>
        {vendorDocs.officialDoc ? (
          <div className="found-box">
            <strong>Official deployment documentation found.</strong>
            <p className="muted">
              Confidence: {vendorDocs.officialDoc.confidence}%
            </p>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void openInExplorer(vendorDocs.officialDoc!.url).catch(() => {})}
            >
              Open official documentation
            </button>
          </div>
        ) : (
          <p className="muted">
            No verified vendor document on file. Use the research entry points below — they search
            in priority order (vendor docs → GitHub → Microsoft Learn → SilentInstallHQ → Advanced
            Installer → ManageEngine).
          </p>
        )}
        <p className="muted small">
          Researching: {vendorDocs.topics.join(", ")}.
        </p>
        <ul className="vendor-doc-list">
          {vendorDocs.sources.map((s) => (
            <li key={s.label}>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => void openInExplorer(s.url).catch(() => {})}
              >
                {s.label}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel advisor-returncodes">
        <h2>Recommended Intune Return Codes</h2>
        <table className="forge-table compact">
          <thead>
            <tr>
              <th>Code</th>
              <th>Type</th>
              <th>Meaning</th>
            </tr>
          </thead>
          <tbody>
            {advisor.returnCodes.map((rc) => (
              <tr key={rc.code}>
                <td className="mono">{rc.code}</td>
                <td>{rc.type}</td>
                <td>{rc.meaning}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => {
            const text = advisor.returnCodes.map((rc) => `${rc.code} = ${rc.meaning}`).join("\n");
            void navigator.clipboard.writeText(text);
            showToast("Return codes copied.", "success");
          }}
        >
          Copy return codes
        </button>
      </section>

      <section className="panel advisor-winget">
        <div className="advisor-recommend-head">
          <h2>Winget Lookup</h2>
          <button type="button" className="btn btn-secondary" disabled={wingetLoading} onClick={() => void runWinget()}>
            {wingetLoading ? "Searching Winget…" : "Search Winget"}
          </button>
        </div>
        {updateAvailable && (
          <div className="found-box update-available">
            <strong>Update Available</strong>
            <p className="muted">
              Installed package: {installedVersion} · Latest (Winget): {winget!.version}
            </p>
            <button type="button" className="btn btn-primary" onClick={createUpdatedPackage}>
              Create Updated Package
            </button>
            <p className="muted small">
              Reuses detection, arguments, variables, Intune and SCCM settings — only the installer,
              version and ProductCode change.
            </p>
          </div>
        )}
        {winget?.found && (
          <>
            <p className="muted">
              Source: Winget · <ConfidencePill value={winget.confidencePercent} />
            </p>
            <dl className="analyze-modal-dl">
              <dt>Package Identifier</dt>
              <dd className="mono small">{winget.packageIdentifier}</dd>
              <dt>Package Name</dt>
              <dd>{winget.packageName}</dd>
              <dt>Publisher</dt>
              <dd>{winget.publisher || "—"}</dd>
              <dt>Version</dt>
              <dd>{winget.version || "—"}</dd>
              <dt>Moniker</dt>
              <dd>{winget.moniker || "—"}</dd>
              <dt>License</dt>
              <dd>{winget.license || "—"}</dd>
              <dt>Homepage</dt>
              <dd className="mono small">{winget.homepage || "—"}</dd>
              <dt>Installer Url</dt>
              <dd className="mono small">{winget.installerUrl || "—"}</dd>
              <dt>Release Notes Url</dt>
              <dd className="mono small">{winget.releaseNotesUrl || "—"}</dd>
            </dl>
            <div className="modal-actions">
              {winget.homepage && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => void openInExplorer(winget.homepage).catch(() => {})}
                >
                  View Winget Package
                </button>
              )}
              <button type="button" className="btn btn-primary" onClick={importWinget}>
                Import Winget Metadata
              </button>
            </div>
          </>
        )}
        {winget && !winget.found && <p className="muted">{winget.message}</p>}
      </section>
    </div>
  );
}
