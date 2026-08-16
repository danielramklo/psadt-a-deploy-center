import { useState } from "react";
import { decodeErrorCode, LOG_PATHS, type CodeExplanation } from "../../core/troubleshoot";

export function TroubleshootingTab() {
  const [input, setInput] = useState("");
  const [result, setResult] = useState<CodeExplanation | null>(null);

  const decode = () => setResult(decodeErrorCode(input));

  return (
    <div className="tab-pane">
      <h3>Troubleshooting Assistant</h3>
      <p className="muted">
        Decode Intune HRESULTs, Win32 app failures, MSI exit codes, PSADT exit codes, and detection
        failures.
      </p>

      <div className="panel">
        <h4>Decode an error code</h4>
        <div className="path-row">
          <input
            value={input}
            placeholder="e.g. 1603, 3010, 0x87D1041C"
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") decode();
            }}
          />
          <button type="button" className="btn btn-primary" onClick={decode}>
            Explain
          </button>
        </div>

        {result && (
          <div className={`troubleshoot-result ${result.category === "Unknown" ? "unknown" : ""}`}>
            <div className="troubleshoot-head">
              <span className="mono">{result.code}</span>
              <span className="verify-badge">{result.category}</span>
            </div>
            <div className="troubleshoot-title">{result.title}</div>
            <p>{result.meaning}</p>
            <p className="troubleshoot-fix">
              <strong>Recommended fix:</strong> {result.recommendation}
            </p>
          </div>
        )}
      </div>

      <div className="panel">
        <h4>Common log paths</h4>
        <h5>Intune (IntuneManagementExtension)</h5>
        <ul className="log-path-list">
          {LOG_PATHS.intune.map((p) => (
            <li key={p}>
              <code className="inline-code">{p}</code>
            </li>
          ))}
        </ul>
        <h5>PSADT</h5>
        <ul className="log-path-list">
          <li>
            <code className="inline-code">%ProgramData%\&lt;Company&gt;\Logs\&lt;Application&gt;\install.log</code>
          </li>
        </ul>
        <h5>Configuration Manager</h5>
        <ul className="log-path-list">
          {LOG_PATHS.sccm.map((p) => (
            <li key={p}>
              <code className="inline-code">C:\Windows\CCM\Logs\{p}</code>
            </li>
          ))}
        </ul>
      </div>

      <div className="panel">
        <h4>Detection failures</h4>
        <p className="muted">
          If install succeeds but Intune reports failure (e.g. <code className="inline-code">0x87D1041C</code>),
          the detection rule did not match. With Registry Tracking + Version, confirm:
        </p>
        <ul>
          <li>The registry key was written: <code className="inline-code">HKLM:\SOFTWARE\&lt;Company&gt;\InstalledApps\&lt;App&gt;</code></li>
          <li><code className="inline-code">InstallStatus = Installed</code></li>
          <li><code className="inline-code">Version</code> equals the exact deployed version</li>
        </ul>
      </div>
    </div>
  );
}
