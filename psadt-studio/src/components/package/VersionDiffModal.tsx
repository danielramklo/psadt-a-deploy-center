import { useEffect, useState } from "react";
import { useApp } from "../../store/AppContext";
import { prepareBuildArtifacts } from "../../core/buildPackage";
import { diffLines, diffPackages } from "../../core/diff";
import type { DiffLine, FieldDiff } from "../../core/diff";

type Tab = "package" | "script";

export function VersionDiffModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { pkg, previousVersionSnapshot, settings } = useApp();
  const [tab, setTab] = useState<Tab>("package");
  const [scriptDiff, setScriptDiff] = useState<DiffLine[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const fieldDiffs: FieldDiff[] = previousVersionSnapshot
    ? diffPackages(previousVersionSnapshot, pkg)
    : [];

  useEffect(() => {
    if (!open || tab !== "script" || !previousVersionSnapshot) return;
    let active = true;
    setLoading(true);
    setError("");
    void Promise.all([
      prepareBuildArtifacts(previousVersionSnapshot, settings),
      prepareBuildArtifacts(pkg, settings),
    ])
      .then(([prev, next]) => {
        if (!active) return;
        setScriptDiff(diffLines(prev.invokeAppDeployScript, next.invokeAppDeployScript));
      })
      .catch((err) => {
        if (active) setError(String(err instanceof Error ? err.message : err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, tab, previousVersionSnapshot, pkg, settings]);

  if (!open) return null;

  const changedCount = fieldDiffs.filter((f) => f.changed).length;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal psadt-code-modal version-diff-modal">
        <h2>Compare Versions</h2>
        {!previousVersionSnapshot ? (
          <p className="muted">
            No previous version captured. Use <strong>Create New Version</strong> from the library,
            import the new installer, then compare.
          </p>
        ) : (
          <>
            <p className="lead muted">
              Previous v{previousVersionSnapshot.metadata.version || "?"} → New v
              {pkg.metadata.version || "?"} · {changedCount} change
              {changedCount === 1 ? "" : "s"} detected.
            </p>

            <div className="psadt-code-tabs">
              <button
                type="button"
                className={`psadt-code-tab ${tab === "package" ? "active" : ""}`}
                onClick={() => setTab("package")}
              >
                Package Changes
              </button>
              <button
                type="button"
                className={`psadt-code-tab ${tab === "script" ? "active" : ""}`}
                onClick={() => setTab("script")}
              >
                Script Changes
              </button>
            </div>

            {tab === "package" && (
              <table className="forge-table compact diff-table">
                <thead>
                  <tr>
                    <th>Field</th>
                    <th>Current Package</th>
                    <th>New Package</th>
                  </tr>
                </thead>
                <tbody>
                  {fieldDiffs.map((f) => (
                    <tr key={f.label} className={f.changed ? "diff-changed" : ""}>
                      <td>{f.label}</td>
                      <td className="mono small">{f.previous}</td>
                      <td className="mono small">
                        {f.next}
                        {f.changed && <span className="diff-flag"> changed</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tab === "script" && (
              <>
                {loading && (
                  <div className="analyze-loading">
                    <span className="btn-spinner" aria-hidden /> Generating script diff…
                  </div>
                )}
                {error && <div className="alert error">{error}</div>}
                {!loading && !error && scriptDiff && (
                  <pre className="psadt-code-body diff-view">
                    {scriptDiff.map((line, i) => (
                      <div key={i} className={`diff-line ${line.op}`}>
                        <span className="diff-gutter">
                          {line.op === "added" ? "+" : line.op === "removed" ? "-" : " "}
                        </span>
                        {line.text}
                      </div>
                    ))}
                  </pre>
                )}
              </>
            )}
          </>
        )}

        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
