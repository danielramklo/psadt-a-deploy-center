import { useMemo } from "react";
import { useApp } from "../../store/AppContext";
import { PackageIcon } from "../../components/dashboard/PackageIcon";
import { Icon } from "../Icon";
import type { PackageLibraryEntry } from "../../services/tauriClient";

function isReady(e: PackageLibraryEntry): boolean {
  return /ready|klar/i.test(e.lastBuildStatus);
}
function isFailed(e: PackageLibraryEntry): boolean {
  return /fail|fel|error/i.test(e.lastBuildStatus);
}
function missingDetection(e: PackageLibraryEntry): boolean {
  const d = e.detectionMethod?.trim().toLowerCase();
  return !d || d === "ingen" || d === "none";
}

export function ForgeDashboard() {
  const {
    library,
    setSection,
    startPackageMode,
    startAnalyzeInstaller,
    startAutoPackage,
    openPackageDetail,
    refreshLibrary,
  } = useApp();

  const stats = useMemo(() => {
    return {
      total: library.length,
      ready: library.filter(isReady).length,
      missingIcon: library.filter((e) => !e.iconPath?.trim()).length,
      missingDetection: library.filter(missingDetection).length,
      updates: 0,
      failed: library.filter(isFailed).length,
    };
  }, [library]);

  const recent = library.slice(0, 8);

  const startNew = (mode: "msi" | "exe") => {
    startPackageMode(mode);
    setSection("new");
  };

  const cards: { label: string; value: number; tone: string; icon: string }[] = [
    { label: "Total Packages", value: stats.total, tone: "neutral", icon: "boxes" },
    { label: "Ready Packages", value: stats.ready, tone: "good", icon: "check" },
    { label: "Packages Missing Icons", value: stats.missingIcon, tone: "warn", icon: "cube" },
    { label: "Packages Missing Detection", value: stats.missingDetection, tone: "warn", icon: "search" },
    { label: "Updates Available", value: stats.updates, tone: "neutral", icon: "refresh" },
    { label: "Failed Builds", value: stats.failed, tone: stats.failed ? "bad" : "neutral", icon: "list" },
  ];

  return (
    <div className="forge-dashboard">
      <section className="stat-grid">
        {cards.map((c) => (
          <div key={c.label} className={`stat-card tone-${c.tone}`}>
            <div className="stat-card-icon">
              <Icon name={c.icon} size={20} />
            </div>
            <div>
              <div className="stat-value">{c.value}</div>
              <div className="stat-label">{c.label}</div>
            </div>
          </div>
        ))}
      </section>

      <section className="quick-actions">
        <button type="button" className="qa-btn primary" onClick={() => void startAutoPackage()}>
          <Icon name="bolt" /> Auto-Package (Autonomous)
        </button>
        <button type="button" className="qa-btn primary" onClick={() => startNew("msi")}>
          <Icon name="plus" /> New MSI Package
        </button>
        <button type="button" className="qa-btn primary" onClick={() => startNew("exe")}>
          <Icon name="plus" /> New EXE Package
        </button>
        <button type="button" className="qa-btn" onClick={() => startAnalyzeInstaller()}>
          <Icon name="search" /> Analyze Installer
        </button>
        <button type="button" className="qa-btn" onClick={() => setSection("library")}>
          <Icon name="boxes" /> Open Package Library
        </button>
        <button type="button" className="qa-btn" onClick={() => setSection("repository")}>
          <Icon name="folder" /> Repository
        </button>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h3>Recent Packages</h3>
          <div className="panel-head-actions">
            <button type="button" className="btn btn-ghost" onClick={() => void refreshLibrary()}>
              <Icon name="refresh" size={14} /> Refresh
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setSection("library")}>
              View all
            </button>
          </div>
        </div>
        {recent.length === 0 ? (
          <p className="muted empty-hint">
            No packages yet. Create your first package or scan a repository.
          </p>
        ) : (
          <div className="forge-table-wrap">
            <table className="forge-table">
              <thead>
                <tr>
                  <th></th>
                  <th>Application</th>
                  <th>Version</th>
                  <th>Publisher</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Last Build</th>
                  <th>Detection Method</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {recent.map((e) => (
                  <tr key={e.id}>
                    <td>
                      <PackageIcon iconPath={e.iconPath} applicationName={e.applicationName} />
                    </td>
                    <td className="strong">{e.applicationName || "(Untitled)"}</td>
                    <td>{e.currentVersion || "—"}</td>
                    <td>{e.publisher || "—"}</td>
                    <td>{(e.installerType || "").toUpperCase() || "—"}</td>
                    <td>
                      <span
                        className={`status-pill ${
                          isReady(e) ? "ok" : isFailed(e) ? "err" : "warn"
                        }`}
                      >
                        {isReady(e) ? "Ready" : isFailed(e) ? "Failed" : "Incomplete"}
                      </span>
                    </td>
                    <td>{e.lastBuildDate || "—"}</td>
                    <td>{e.detectionMethod || "—"}</td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="btn btn-ghost"
                          onClick={() => void openPackageDetail(e)}
                        >
                          Open
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
