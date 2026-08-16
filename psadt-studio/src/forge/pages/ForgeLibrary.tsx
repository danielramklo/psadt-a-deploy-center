import { useMemo, useState } from "react";
import { useApp } from "../../store/AppContext";
import { PackageIcon } from "../../components/dashboard/PackageIcon";
import { Icon } from "../Icon";
import { openPathSafely } from "../../utils/safeOpen";
import { detectionDisplayFromLibraryEntry } from "../../core/detectionLabel";
import type { PackageLibraryEntry } from "../../services/tauriClient";

function isReady(e: PackageLibraryEntry): boolean {
  return /ready|imported|klar/i.test(e.lastBuildStatus);
}
function isFailed(e: PackageLibraryEntry): boolean {
  return /fail|fel|error|broken/i.test(e.lastBuildStatus);
}

interface Health {
  cls: "ok" | "warn" | "err" | "info";
  label: "Ready" | "Review Needed" | "Broken" | "Update Available";
  issues: string[];
}

function packageHealth(e: PackageLibraryEntry): Health {
  const issues: string[] = [];
  const detection = detectionDisplayFromLibraryEntry(e);

  if (!e.iconPath?.trim()) issues.push("Missing Company Portal Icon");
  if (!e.intuneWinPath?.trim()) issues.push("Missing IntuneWin");
  if (!detection.versionAware) issues.push("Detection not version-aware");
  if (!e.description?.trim()) issues.push("Missing documentation");
  if (isFailed(e)) issues.push("Failed Build");

  if (isFailed(e)) return { cls: "err", label: "Broken", issues };
  if (issues.length === 0 && isReady(e)) return { cls: "ok", label: "Ready", issues };
  if (issues.length > 0) return { cls: "warn", label: "Review Needed", issues };
  return { cls: "info", label: "Update Available", issues: ["Package may need a newer version build"] };
}

export function ForgeLibrary() {
  const {
    library,
    openPackageDetail,
    startNewVersion,
    deletePackageEntry,
    refreshLibrary,
    buildIntuneWinForCurrent,
    runBuild,
    startAutoPackage,
  } = useApp();
  const [query, setQuery] = useState("");
  const [toDelete, setToDelete] = useState<PackageLibraryEntry | null>(null);
  const [alsoDisk, setAlsoDisk] = useState(false);
  const [healthDetail, setHealthDetail] = useState<Health | null>(null);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return library;
    return library.filter(
      (e) =>
        e.applicationName.toLowerCase().includes(q) ||
        e.publisher.toLowerCase().includes(q) ||
        e.repositoryTag.toLowerCase().includes(q),
    );
  }, [library, query]);

  const confirmDelete = async () => {
    if (!toDelete) return;
    await deletePackageEntry(toDelete, alsoDisk);
    setToDelete(null);
    setAlsoDisk(false);
  };

  return (
    <div className="forge-library">
      <p className="page-help">
        Manage packages that are already tracked by PSADT - A Deploy Center.
      </p>

      <div className="library-toolbar">
        <div className="search-box">
          <Icon name="search" size={16} />
          <input
            type="text"
            placeholder="Search by application, publisher, or repository tag…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <button type="button" className="btn btn-secondary" onClick={() => void startAutoPackage()}>
          <Icon name="bolt" size={14} /> Auto-Package
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => void refreshLibrary()}>
          <Icon name="refresh" size={14} /> Refresh
        </button>
      </div>

      {rows.length === 0 ? (
        <p className="muted empty-hint">No packages match your search.</p>
      ) : (
        <div className="forge-table-wrap panel">
          <table className="forge-table">
            <thead>
              <tr>
                <th></th>
                <th>Application</th>
                <th>Version</th>
                <th>Publisher</th>
                <th>Installer</th>
                <th>Detection Method</th>
                <th>Detection Status</th>
                <th>Intune</th>
                <th>Last Build</th>
                <th>Health</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => {
                const detection = detectionDisplayFromLibraryEntry(e);
                const health = packageHealth(e);
                return (
                  <tr key={e.id}>
                    <td>
                      <PackageIcon iconPath={e.iconPath} applicationName={e.applicationName} />
                    </td>
                    <td className="strong">{e.applicationName || "(Untitled)"}</td>
                    <td>{e.currentVersion || "—"}</td>
                    <td>{e.publisher || "—"}</td>
                    <td>{(e.installerType || "").toUpperCase() || "—"}</td>
                    <td>{detection.method}</td>
                    <td className="small">{detection.status}</td>
                    <td>
                      {e.intuneWinPath?.trim() ? (
                        <span className="status-pill ok">Built</span>
                      ) : (
                        <span className="muted">Missing</span>
                      )}
                    </td>
                    <td>{e.lastBuildDate || "—"}</td>
                    <td>
                      <button
                        type="button"
                        className={`status-pill health-pill ${health.cls}`}
                        onClick={() => setHealthDetail(health)}
                      >
                        {health.label}
                      </button>
                    </td>
                    <td>
                      <div className="row-actions labeled-actions">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => void openPackageDetail(e)}
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          className="btn btn-build btn-sm"
                          onClick={() => {
                            void openPackageDetail(e).then(() => runBuild());
                          }}
                        >
                          Build
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => void startNewVersion(e)}
                        >
                          New Version
                        </button>
                        <details className="action-menu">
                          <summary className="btn btn-ghost btn-sm">More</summary>
                          <div className="action-menu-panel">
                            <button
                              type="button"
                              className="btn btn-ghost"
                              disabled={!e.outputPath?.trim()}
                              onClick={() => {
                                void openPackageDetail(e).then(() => buildIntuneWinForCurrent());
                              }}
                            >
                              Build IntuneWin
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost"
                              disabled={!e.outputPath?.trim()}
                              onClick={() =>
                                void openPathSafely(e.outputPath, "folder", "Open Output")
                              }
                            >
                              Open Output
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost"
                              disabled={!e.outputPath?.trim()}
                              onClick={() =>
                                void openPathSafely(
                                  `${e.outputPath}\\README.md`,
                                  "file",
                                  "View Documentation",
                                )
                              }
                            >
                              View Documentation
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost danger"
                              onClick={() => {
                                setToDelete(e);
                                setAlsoDisk(false);
                              }}
                            >
                              Delete
                            </button>
                          </div>
                        </details>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {healthDetail && (
        <div className="modal-overlay" onClick={() => setHealthDetail(null)}>
          <div className="modal-card" onClick={(ev) => ev.stopPropagation()}>
            <h3>Package Health — {healthDetail.label}</h3>
            {healthDetail.issues.length === 0 ? (
              <p className="muted">All checks passed.</p>
            ) : (
              <ul>
                {healthDetail.issues.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </ul>
            )}
            <div className="modal-actions">
              <button type="button" className="btn btn-primary" onClick={() => setHealthDetail(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {toDelete && (
        <div className="modal-overlay" onClick={() => setToDelete(null)}>
          <div className="modal-card" onClick={(ev) => ev.stopPropagation()}>
            <h3>Delete Package</h3>
            <p>
              Remove <strong>{toDelete.applicationName}</strong> v
              {toDelete.currentVersion}?
            </p>
            <label className="radio-row">
              <input
                type="radio"
                name="del"
                checked={!alsoDisk}
                onChange={() => setAlsoDisk(false)}
              />
              <span>Remove from DeployCenter library only</span>
            </label>
            <label className="radio-row">
              <input
                type="radio"
                name="del"
                checked={alsoDisk}
                onChange={() => setAlsoDisk(true)}
              />
              <span>
                Remove from library <strong>and</strong> delete package files from disk
                {toDelete.outputPath ? (
                  <span className="muted block">{toDelete.outputPath}</span>
                ) : null}
              </span>
            </label>
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setToDelete(null)}>
                Cancel
              </button>
              <button type="button" className="btn btn-danger" onClick={() => void confirmDelete()}>
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
