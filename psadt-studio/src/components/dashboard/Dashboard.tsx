import { useCallback, useEffect, useMemo, useState } from "react";
import { PackageIcon } from "./PackageIcon";
import { useApp } from "../../store/AppContext";
import type { PackageLibraryEntry } from "../../services/tauriClient";
import { checkPackageVersion } from "../../versionProviders";
import { logButtonClick, showToast } from "../../utils/toast";

type StatusFilter = "all" | "ready" | "updates" | "failed" | "missingIcon";

function formatBuildStatus(status: string): { label: string; className: string } {
  switch (status) {
    case "Ready":
      return { label: "Klar", className: "ready" };
    case "UpdateAvailable":
      return { label: "Uppdatering", className: "update" };
    case "Failed":
      return { label: "Misslyckad", className: "failed" };
    default:
      return { label: status || "Okänd", className: "unknown" };
  }
}

function formatDate(iso: string): string {
  if (!iso.trim()) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("sv-SE", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function Dashboard() {
  const {
    pkg,
    setHomeView,
    setAdvancedMode,
    setPackagingMode,
    setPage,
    startPackageMode,
    openPackage,
    library,
    refreshLibrary,
    startAnalyzeInstaller,
    openPortalIconFix,
    openPackageProject,
    startNewVersion,
  } = useApp();

  const [versionChecks, setVersionChecks] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    void refreshLibrary();
  }, [refreshLibrary]);

  const stats = useMemo(() => {
    const total = library.length;
    const ready = library.filter((p) => p.lastBuildStatus === "Ready").length;
    const updates = library.filter((p) => p.lastBuildStatus === "UpdateAvailable").length;
    const failed = library.filter((p) => p.lastBuildStatus === "Failed").length;
    const missingDetection = library.filter((p) => !p.detectionMethod).length;
    const missingIcon = library.filter((p) => !p.iconPath).length;
    return { total, ready, updates, failed, missingDetection, missingIcon };
  }, [library]);

  const recentBuilt = useMemo(
    () =>
      [...library]
        .filter((e) => e.lastBuildDate)
        .sort((a, b) => (b.lastBuildDate > a.lastBuildDate ? 1 : -1))
        .slice(0, 5),
    [library],
  );

  const filteredLibrary = useMemo(() => {
    const q = search.trim().toLowerCase();
    return library.filter((entry) => {
      if (statusFilter === "ready" && entry.lastBuildStatus !== "Ready") return false;
      if (statusFilter === "updates" && entry.lastBuildStatus !== "UpdateAvailable") {
        return false;
      }
      if (statusFilter === "failed" && entry.lastBuildStatus !== "Failed") return false;
      if (statusFilter === "missingIcon" && entry.iconPath?.trim()) return false;
      if (!q) return true;
      const hay = [
        entry.applicationName,
        entry.publisher,
        entry.currentVersion,
        entry.detectionMethod,
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [library, search, statusFilter]);

  const checkVersion = useCallback(async (entry: PackageLibraryEntry) => {
    logButtonClick(`Kontrollera version — ${entry.applicationName}`);
    showToast("Kontrollerar version…");
    const result = await checkPackageVersion(
      entry.applicationName,
      entry.publisher,
      entry.currentVersion,
    );
    setVersionChecks((prev) => ({
      ...prev,
      [entry.id]: result.message,
    }));
    showToast(result.message, result.updateAvailable ? "warn" : "success");
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshLibrary();
      showToast("Bibliotek uppdaterat.", "success");
    } finally {
      setRefreshing(false);
    }
  };

  const startMsi = () => {
    startPackageMode("msi");
    setHomeView("wizard");
  };

  const startExe = () => {
    startPackageMode("exe");
    setHomeView("wizard");
  };

  const hasDraft =
    Boolean(pkg.metadata.applicationName.trim()) ||
    pkg.sourceFiles.length > 0;

  return (
    <div className="dashboard-page">
      <aside className="dashboard-sidebar">
        <div className="dashboard-brand">
          <div className="dashboard-brand-icon" aria-hidden>
            PS
          </div>
          <div>
            <h1>PSADT Studio</h1>
            <p>PSAppDeployToolkit v4.1.8</p>
          </div>
        </div>

        <nav className="dashboard-nav" aria-label="Huvudnavigering">
          <button type="button" className="dashboard-nav-item active">
            <span className="dashboard-nav-icon" aria-hidden>
              ◉
            </span>
            Översikt
          </button>
          <button
            type="button"
            className="dashboard-nav-item"
            onClick={() => void openPackage()}
          >
            <span className="dashboard-nav-icon" aria-hidden>
              ◫
            </span>
            Öppna projekt
          </button>
          <button
            type="button"
            className="dashboard-nav-item"
            onClick={() => {
              setAdvancedMode(true);
              setPage("security");
            }}
          >
            <span className="dashboard-nav-icon" aria-hidden>
              🛡
            </span>
            Säkerhet & distribution
          </button>
          <button
            type="button"
            className="dashboard-nav-item"
            onClick={() => {
              setAdvancedMode(true);
              setPage("settings");
            }}
          >
            <span className="dashboard-nav-icon" aria-hidden>
              ⚙
            </span>
            Inställningar
          </button>
        </nav>

        <div className="dashboard-sidebar-footer">
          Paket sparas i
          <br />
          %ProgramData%\PSADT Studio\Library
        </div>
      </aside>

      <div className="dashboard-main">
        <header className="dashboard-topbar">
          <div>
            <h2>Översikt</h2>
            <p className="lead">
              Skapa, hantera och bygg PSADT v4-paket för Intune och Configuration Manager.
            </p>
          </div>
          <div className="dashboard-topbar-actions">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={refreshing}
              onClick={() => void handleRefresh()}
            >
              {refreshing ? "Uppdaterar…" : "Uppdatera bibliotek"}
            </button>
          </div>
        </header>

        <div className="dashboard-scroll">
          <section className="dashboard-stats" aria-label="Statistik">
            <div className="stat-card neutral">
              <span className="stat-label">Totalt paket</span>
              <strong className="stat-value">{stats.total}</strong>
            </div>
            <button
              type="button"
              className="stat-card ok dashboard-stat-btn"
              onClick={() => setStatusFilter("ready")}
            >
              <span className="stat-label">Klara</span>
              <strong className="stat-value">{stats.ready}</strong>
            </button>
            <button
              type="button"
              className="stat-card warn dashboard-stat-btn"
              onClick={() => setStatusFilter("updates")}
            >
              <span className="stat-label">Uppdateringar</span>
              <strong className="stat-value">{stats.updates}</strong>
            </button>
            <button
              type="button"
              className="stat-card error dashboard-stat-btn"
              onClick={() => setStatusFilter("failed")}
            >
              <span className="stat-label">Misslyckade</span>
              <strong className="stat-value">{stats.failed}</strong>
            </button>
            <button
              type="button"
              className="stat-card dashboard-stat-btn"
              onClick={() => setStatusFilter("missingIcon")}
            >
              <span className="stat-label">Saknar ikon</span>
              <strong className="stat-value">{stats.missingIcon}</strong>
            </button>
          </section>

          {recentBuilt.length > 0 && (
            <section className="dashboard-recent">
              <h3 className="dashboard-section-title">Senaste byggda paket</h3>
              <ul className="dashboard-recent-list">
                {recentBuilt.map((entry) => (
                  <li key={entry.id}>
                    <button
                      type="button"
                      className="dashboard-recent-item"
                      onClick={() => void openPackageProject(entry)}
                    >
                      <PackageIcon iconPath={entry.iconPath} applicationName={entry.applicationName} />
                      <span>
                        <strong>{entry.applicationName}</strong>
                        <span className="muted small">
                          v{entry.currentVersion} · {formatDate(entry.lastBuildDate)}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <p className="dashboard-section-title">Snabbstart</p>
          <section className="dashboard-actions" aria-label="Snabbstart">
            <button type="button" className="action-card primary" onClick={startMsi}>
              <span className="action-card-icon" aria-hidden>
                📦
              </span>
              <h3>Nytt MSI-paket</h3>
              <p>Importera MSI, läs metadata och bygg ett komplett PSADT v4-paket.</p>
            </button>
            <button type="button" className="action-card" onClick={startExe}>
              <span className="action-card-icon" aria-hidden>
                ⚙
              </span>
              <h3>Nytt EXE-paket</h3>
              <p>Setup.exe med föreslagna silent switches och registry-detection.</p>
            </button>
            <button type="button" className="action-card" onClick={startAnalyzeInstaller}>
              <span className="action-card-icon" aria-hidden>
                🔍
              </span>
              <h3>Analyze installer</h3>
              <p>Analysera MSI/EXE och tillämpa rekommendationer med ett klick.</p>
            </button>
            <button
              type="button"
              className="action-card"
              onClick={() => setPackagingMode(true)}
            >
              <span className="action-card-icon" aria-hidden>
                🧭
              </span>
              <h3>Paketeringsanalys</h3>
              <p>
                Komplex paketering: licens/UNC, körkontext, staging, Intune & SCCM
                med källhänvisning.
              </p>
            </button>
          </section>

          {(stats.missingDetection > 0 || stats.missingIcon > 0) && (
            <div className="dashboard-alerts">
              {stats.missingDetection > 0 && (
                <button
                  type="button"
                  className="dashboard-alert-pill dashboard-alert-btn"
                  onClick={() => setStatusFilter("all")}
                >
                  {stats.missingDetection} paket saknar detection
                </button>
              )}
              {stats.missingIcon > 0 && (
                <button
                  type="button"
                  className="dashboard-alert-pill dashboard-alert-btn"
                  onClick={() => setStatusFilter("missingIcon")}
                >
                  {stats.missingIcon} paket saknar portalikon — klicka för att visa
                </button>
              )}
            </div>
          )}

          <section className="dashboard-library" aria-label="Paketbibliotek">
            <div className="dashboard-library-toolbar">
              <h3>Paketbibliotek</h3>
              <div className="dashboard-library-filters">
                <input
                  type="search"
                  className="dashboard-search"
                  placeholder="Sök app, utgivare, version…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label="Sök paket"
                />
                {(
                  [
                    ["all", "Alla"],
                    ["ready", "Klara"],
                    ["updates", "Uppdateringar"],
                    ["failed", "Misslyckade"],
                    ["missingIcon", "Saknar ikon"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    className={`filter-chip ${statusFilter === id ? "active" : ""}`}
                    onClick={() => setStatusFilter(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {library.length === 0 ? (
              <div className="dashboard-empty">
                <div className="dashboard-empty-icon" aria-hidden>
                  📂
                </div>
                <h4>Inget paket i biblioteket ännu</h4>
                <p>
                  När du bygger ditt första PSADT v4-paket sparas det här så du snabbt kan
                  öppna, uppdatera versioner och hitta output-mappen.
                </p>
                <div className="dashboard-empty-actions">
                  <button type="button" className="btn btn-primary" onClick={startMsi}>
                    Skapa MSI-paket
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={startExe}>
                    Skapa EXE-paket
                  </button>
                </div>
              </div>
            ) : filteredLibrary.length === 0 ? (
              <div className="dashboard-empty">
                <h4>Inga träffar</h4>
                <p>Ändra sökning eller filter för att visa paket.</p>
              </div>
            ) : (
              <div className="dashboard-table-wrap">
                <table className="dashboard-table">
                  <thead>
                    <tr>
                      <th>Applikation</th>
                      <th>Version</th>
                      <th>Senaste build</th>
                      <th>Detection</th>
                      <th>Uppdatering</th>
                      <th>Åtgärder</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLibrary.map((entry) => {
                      const status = formatBuildStatus(entry.lastBuildStatus);
                      const missingIcon = !entry.iconPath?.trim();
                      return (
                        <tr
                          key={entry.id}
                          className={`dashboard-row-clickable ${missingIcon ? "row-missing-icon" : ""}`}
                          onClick={() => void openPackageProject(entry)}
                        >
                          <td>
                            <div className="pkg-cell">
                              <PackageIcon
                                iconPath={entry.iconPath}
                                applicationName={entry.applicationName}
                              />
                              <div>
                                <p className="pkg-name">{entry.applicationName}</p>
                                <p className="pkg-meta">
                                  {entry.publisher || "Okänd utgivare"}
                                </p>
                                {entry.previousVersions.length > 0 && (
                                  <p className="pkg-meta">
                                    Tidigare: {entry.previousVersions.join(", ")}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>
                          <td>
                            <strong>{entry.currentVersion || "—"}</strong>
                          </td>
                          <td>
                            <div>{formatDate(entry.lastBuildDate)}</div>
                            <span className={`status-badge ${status.className}`}>
                              {status.label}
                            </span>
                          </td>
                          <td className="small">
                            {entry.detectionMethod || (
                              <span className="muted">Saknas</span>
                            )}
                          </td>
                          <td className="small">
                            {versionChecks[entry.id] ??
                              (entry.lastBuildStatus === "UpdateAvailable"
                                ? "Ny version?"
                                : "—")}
                          </td>
                          <td>
                            <div
                              className="table-actions"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {missingIcon && (
                                <button
                                  type="button"
                                  className="btn btn-primary small"
                                  onClick={() => void openPortalIconFix(entry)}
                                >
                                  Fixa ikon
                                </button>
                              )}
                              <button
                                type="button"
                                className="btn btn-secondary small"
                                onClick={() => void startNewVersion(entry)}
                              >
                                Ny version
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost small"
                                onClick={() => void checkVersion(entry)}
                              >
                                Kontrollera
                              </button>
                              {entry.outputPath && (
                                <button
                                  type="button"
                                  className="btn btn-ghost small"
                                  onClick={() => void openPath(entry.outputPath)}
                                >
                                  Output
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {hasDraft && (
          <footer className="dashboard-draft">
            <span>
              Aktuellt utkast:{" "}
              <strong>
                {pkg.metadata.applicationName || "Namnlöst"} v
                {pkg.metadata.version || "—"}
              </strong>
            </span>
            <button
              type="button"
              className="btn btn-primary small"
              onClick={() => setHomeView("wizard")}
            >
              Fortsätt i guiden
            </button>
          </footer>
        )}
      </div>
    </div>
  );

  async function openPath(path: string) {
    const { openPathInExplorer } = await import("../../services/tauriClient");
    try {
      await openPathInExplorer(path);
    } catch (err) {
      showToast(String(err), "error");
    }
  }
}
