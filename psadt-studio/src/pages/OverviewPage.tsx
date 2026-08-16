import { useApp } from "../store/AppContext";

export function OverviewPage() {
  const {
    pkg,
    newPackage,
    loadSamplePackage,
    openPackage,
    validationIssues,
    setPage,
  } = useApp();

  if (!pkg) {
    return (
      <div className="panel">
        <p>No package loaded.</p>
        <button type="button" className="btn btn-primary" onClick={newPackage}>
          New Package
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="card-grid">
        <button type="button" className="stat-card btn" onClick={newPackage}>
          <strong>+</strong>
          <span>New package</span>
        </button>
        <button type="button" className="stat-card btn" onClick={() => openPackage()}>
          <strong>↗</strong>
          <span>Open package.psadtstudio.json</span>
        </button>
        <button type="button" className="stat-card btn" onClick={loadSamplePackage}>
          <strong>◇</strong>
          <span>Load sample (7-Zip)</span>
        </button>
        <button
          type="button"
          className="stat-card btn"
          onClick={() => setPage("settings")}
        >
          <strong>⚙</strong>
          <span>Settings</span>
        </button>
      </div>

      <div className="panel" style={{ marginTop: "1rem" }}>
        <h3 className="panel-title">Current package</h3>
        <div className="grid-2">
          <div>
            <p>
              <span className="muted">Application:</span> {pkg.metadata.applicationName}
            </p>
            <p>
              <span className="muted">Version:</span> {pkg.metadata.version}
            </p>
            <p>
              <span className="muted">Publisher:</span> {pkg.metadata.publisher}
            </p>
          </div>
          <div>
            <p>
              <span className="muted">Install actions:</span> {pkg.installActions.length}
            </p>
            <p>
              <span className="muted">Uninstall actions:</span>{" "}
              {pkg.uninstallActions.length}
            </p>
            <p>
              <span className="muted">Source files:</span> {pkg.sourceFiles.length}
            </p>
          </div>
        </div>
        {pkg.projectPath && (
          <p className="muted" style={{ marginTop: "0.5rem" }}>
            Project: {pkg.projectPath}
          </p>
        )}
      </div>

      <div className="panel">
        <h3 className="panel-title">Validation summary</h3>
        {validationIssues.length === 0 ? (
          <p className="muted">No issues detected.</p>
        ) : (
          <ul className="validation-list">
            {validationIssues.slice(0, 8).map((issue) => (
              <li key={issue.id} className={issue.severity}>
                {issue.message}
              </li>
            ))}
          </ul>
        )}
        {validationIssues.length > 8 && (
          <button type="button" className="btn" onClick={() => setPage("build")}>
            View all on Build page
          </button>
        )}
      </div>
    </div>
  );
}
