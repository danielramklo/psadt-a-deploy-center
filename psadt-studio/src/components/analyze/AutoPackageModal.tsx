import { useApp } from "../../store/AppContext";
import { readyLevelClass } from "../../core/readyScore";

export function AutoPackageModal() {
  const { autoPackage, closeAutoPackage, commitAutoPackage } = useApp();

  if (!autoPackage.visible) return null;

  const { loading, error, result, fileName } = autoPackage;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auto-package-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) closeAutoPackage();
      }}
    >
      <div className="modal analyze-modal auto-package-modal">
        <h2 id="auto-package-title">Auto-Package</h2>
        <p className="lead">
          Drop in an installer — DeployCenter analyzes it, applies the Packaging Advisor and
          knowledge base, configures detection, registry tracking, arguments and documentation, then
          builds a production-ready PSADT v4 package.
        </p>

        {loading && (
          <div className="analyze-loading">
            <span className="btn-spinner" aria-hidden />
            Analyzing and auto-configuring…
          </div>
        )}

        {error && !loading && (
          <div className="build-alert error">
            <strong>Auto-Package failed</strong>
            <p className="build-message">{error}</p>
            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={closeAutoPackage}>
                Close
              </button>
            </div>
          </div>
        )}

        {result && !loading && !error && (
          <>
            <div className="analyze-summary">
              <strong>{result.pkg.metadata.applicationName || fileName}</strong>
              <span className="muted">
                v{result.pkg.metadata.version || "—"} ·{" "}
                {result.pkg.metadata.publisher || "Unknown publisher"}
              </span>
              {result.knownPackageName && (
                <span className="status-pill ok">Known Package: {result.knownPackageName}</span>
              )}
            </div>

            <div className="auto-package-score">
              <span className="advisor-score-number">{result.score.score}</span>
              <span className="advisor-score-max">/100</span>
              <span className={`status-pill ${readyLevelClass(result.score.level)}`}>
                {result.score.level}
              </span>
            </div>

            <div className="found-box">
              <h3>Automatic decisions</h3>
              <div className="auto-decision-list">
                {result.decisions.map((d, i) => (
                  <div key={i} className="auto-decision-row">
                    <span className="auto-decision-area">{d.area}</span>
                    <span>
                      {d.value}
                      <span className="muted block small">{d.source}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="modal-actions analyze-modal-actions">
              <button type="button" className="btn btn-ghost" onClick={closeAutoPackage}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => commitAutoPackage(false)}
              >
                Configure only
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => commitAutoPackage(true)}
              >
                Configure &amp; Build
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
