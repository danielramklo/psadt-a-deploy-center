import { useState } from "react";
import { useApp } from "../../store/AppContext";
import { runPowerShell } from "../../services/tauriClient";
import {
  buildTestScript,
  interpretTestResult,
  TEST_DEFS,
} from "../../core/testLab";
import type { TestKind, TestLabResult } from "../../core/testLab";
import { showToast } from "../../utils/toast";

function OutcomePill({ result }: { result: TestLabResult | undefined }) {
  if (!result || result.outcome === "notRun") return <span className="status-pill">Not run</span>;
  if (result.outcome === "running")
    return <span className="status-pill warn">Running…</span>;
  const cls =
    result.outcome === "pass" ? "ok" : result.outcome === "warning" ? "warn" : "err";
  const label =
    result.outcome === "pass" ? "Pass" : result.outcome === "warning" ? "Warning" : "Fail";
  return <span className={`status-pill ${cls}`}>{label}</span>;
}

export function TestLabTab() {
  const { pkg, settings } = useApp();
  const [results, setResults] = useState<Record<TestKind, TestLabResult | undefined>>({
    install: undefined,
    uninstall: undefined,
    repair: undefined,
    detection: undefined,
  });
  const [busy, setBusy] = useState(false);

  const packageFolder = pkg.lastExportPath?.trim() ?? "";
  const canRun = !!packageFolder;

  const runTest = async (kind: TestKind) => {
    if (!canRun) {
      showToast("Build the package first — no output folder found.", "warn");
      return;
    }
    setBusy(true);
    setResults((r) => ({
      ...r,
      [kind]: { kind, outcome: "running", exitCode: null, message: "", output: "", ranAt: "" },
    }));
    try {
      const script = buildTestScript(kind, packageFolder);
      const res = await runPowerShell({
        script,
        workingDirectory: packageFolder,
        confirmed: !settings.confirmBeforePowerShell,
      });
      const { outcome, message } = interpretTestResult(kind, res.exitCode);
      setResults((r) => ({
        ...r,
        [kind]: {
          kind,
          outcome,
          exitCode: res.exitCode,
          message,
          output: [res.stdout, res.stderr].filter(Boolean).join("\n").slice(-2000),
          ranAt: new Date().toLocaleTimeString(),
        },
      }));
    } catch (e) {
      setResults((r) => ({
        ...r,
        [kind]: {
          kind,
          outcome: "fail",
          exitCode: null,
          message: String(e),
          output: "",
          ranAt: new Date().toLocaleTimeString(),
        },
      }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="test-lab-tab">
      <section className="panel">
        <h2>Test Lab</h2>
        <p className="muted">
          Run the built package against this machine. Use a clean test VM — these tests actually
          install, uninstall, and repair the application.
        </p>
        {!canRun && (
          <div className="build-alert warn">
            Build the package first. Test Lab runs <code>Invoke-AppDeployToolkit.exe</code> from the
            output folder.
          </div>
        )}
        {canRun && <p className="mono small muted">Target: {packageFolder}</p>}

        <ul className="test-lab-list">
          {TEST_DEFS.map((def) => {
            const res = results[def.kind];
            return (
              <li key={def.kind} className="test-lab-item">
                <div className="test-lab-main">
                  <div>
                    <strong>{def.label.replace("Run ", "").replace(" Test", "")}</strong>
                    <p className="muted small mono">{def.hint}</p>
                  </div>
                  <div className="test-lab-actions">
                    <OutcomePill result={res} />
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={busy || !canRun}
                      onClick={() => void runTest(def.kind)}
                    >
                      {def.label}
                    </button>
                  </div>
                </div>
                {res && res.outcome !== "running" && res.message && (
                  <p className="test-lab-message muted small">
                    {res.message}
                    {res.ranAt ? ` · ${res.ranAt}` : ""}
                  </p>
                )}
                {res?.output && (
                  <details className="test-lab-output">
                    <summary>Output</summary>
                    <pre>{res.output}</pre>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
