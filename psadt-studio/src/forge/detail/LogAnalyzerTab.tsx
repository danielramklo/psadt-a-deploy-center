import { useMemo, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { analyzeLog } from "../../core/logAnalyzer";
import { readTextFile } from "../../services/tauriClient";
import { showToast } from "../../utils/toast";

const COMMON_LOG_PATHS = [
  "C:\\ProgramData\\<Company>\\Logs\\<App>  (PSADT client log)",
  "C:\\Windows\\Logs\\Software  (PSADT default)",
  "C:\\ProgramData\\Microsoft\\IntuneManagementExtension\\Logs\\IntuneManagementExtension.log",
  "C:\\ProgramData\\Microsoft\\IntuneManagementExtension\\Logs\\AppWorkload.log",
  "C:\\Windows\\CCM\\Logs\\AppEnforce.log  (SCCM)",
  "%temp%\\MSI*.log  (Windows Installer verbose)",
];

export function LogAnalyzerTab() {
  const [text, setText] = useState("");
  const [analyzed, setAnalyzed] = useState(false);

  const result = useMemo(() => (analyzed ? analyzeLog(text) : null), [analyzed, text]);

  const pickFile = async () => {
    const selected = await open({
      multiple: false,
      filters: [{ name: "Log files", extensions: ["log", "txt"] }],
    });
    if (!selected || typeof selected !== "string") return;
    try {
      const content = await readTextFile(selected);
      setText(content);
      setAnalyzed(true);
    } catch (e) {
      showToast(String(e), "error");
    }
  };

  return (
    <div className="log-analyzer-tab">
      <section className="panel">
        <h2>Log Analyzer</h2>
        <p className="muted">
          Paste a PSADT, Intune, or SCCM log — or open a log file — to detect detection failures,
          missing files, access-denied errors, wrong install switches, and restart issues.
        </p>
        <textarea
          rows={8}
          className="log-input"
          placeholder="Paste log content here…"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setAnalyzed(false);
          }}
        />
        <div className="modal-actions" style={{ justifyContent: "flex-start" }}>
          <button type="button" className="btn btn-secondary" onClick={() => void pickFile()}>
            Open log file…
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!text.trim()}
            onClick={() => setAnalyzed(true)}
          >
            Analyze log
          </button>
          {text && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setText("");
                setAnalyzed(false);
              }}
            >
              Clear
            </button>
          )}
        </div>
      </section>

      {result && (
        <section className="panel">
          <h3>
            Findings — {result.errorCount} error{result.errorCount === 1 ? "" : "s"},{" "}
            {result.warningCount} warning{result.warningCount === 1 ? "" : "s"} ({result.totalLines}{" "}
            lines)
          </h3>
          {result.findings.length === 0 ? (
            <p className="muted">No known failure signatures found in this log.</p>
          ) : (
            <ul className="log-finding-list">
              {result.findings.map((f, i) => (
                <li key={i} className={`log-finding ${f.severity}`}>
                  <div className="log-finding-head">
                    <span className={`status-pill ${f.severity === "error" ? "err" : "warn"}`}>
                      {f.category}
                    </span>
                    <strong>{f.message}</strong>
                  </div>
                  <p className="log-recommendation">{f.recommendation}</p>
                  {f.evidence && <pre className="log-evidence">{f.evidence}</pre>}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="panel">
        <h3>Common log paths</h3>
        <ul className="log-path-list">
          {COMMON_LOG_PATHS.map((p) => (
            <li key={p} className="mono small">
              {p}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
