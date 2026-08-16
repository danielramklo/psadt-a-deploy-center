import { useEffect, useState } from "react";
import { useApp } from "../store/AppContext";
import { runPreflight, type PreflightResult } from "../core/preflight";
import { logButtonClick } from "../utils/toast";

function StatusIcon({ status }: { status: "pass" | "fail" | "warn" }) {
  if (status === "pass") return <span className="step-icon done">✓</span>;
  if (status === "warn") return <span className="step-icon warn">!</span>;
  return <span className="step-icon error">✕</span>;
}

export function PreflightModal() {
  const { preflightOpen, closePreflight, pkg, settings, runBuild } = useApp();
  const [result, setResult] = useState<PreflightResult | null>(null);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!preflightOpen) {
      setResult(null);
      return;
    }
    let active = true;
    setRunning(true);
    void runPreflight(pkg, settings)
      .then((r) => {
        if (active) setResult(r);
      })
      .finally(() => {
        if (active) setRunning(false);
      });
    return () => {
      active = false;
    };
  }, [preflightOpen, pkg, settings]);

  if (!preflightOpen) return null;

  const buildNow = () => {
    logButtonClick("Pre-flight → Build");
    closePreflight();
    void runBuild();
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal preflight-modal">
        <h2>Pre-flight Checks</h2>
        <p className="lead">
          Validation runs before packaging. Failing checks must be fixed before building.
        </p>

        {running && (
          <div className="analyze-loading">
            <span className="btn-spinner" aria-hidden /> Running pre-flight checks…
          </div>
        )}

        {result && (
          <>
            <div className={`preflight-summary ${result.passed ? "ok" : "fail"}`}>
              {result.passed
                ? `All required checks passed${result.warnCount ? ` (${result.warnCount} warning(s))` : ""}.`
                : `${result.failCount} check(s) failed — build is blocked.`}
            </div>
            <ul className="preflight-list">
              {result.checks.map((c) => (
                <li key={c.id} className={`preflight-item ${c.status}`}>
                  <StatusIcon status={c.status} />
                  <div className="preflight-text">
                    <div className="preflight-label">{c.label}</div>
                    <div className="preflight-message">{c.message}</div>
                    {c.fix && c.status === "fail" && (
                      <div className="preflight-fix">Fix: {c.fix}</div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}

        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={closePreflight}>
            Close
          </button>
          <button
            type="button"
            className="btn btn-build"
            disabled={running || !result || !result.passed}
            onClick={buildNow}
          >
            Build Now
          </button>
        </div>
      </div>
    </div>
  );
}
