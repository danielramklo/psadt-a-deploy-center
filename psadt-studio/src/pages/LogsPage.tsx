import { useEffect, useState } from "react";
import { getPowerShellInfo } from "../services/tauriClient";
import { useApp } from "../store/AppContext";

export function LogsPage() {
  const { logs } = useApp();
  const [psInfo, setPsInfo] = useState<string>("");

  useEffect(() => {
    getPowerShellInfo()
      .then(
        (info) =>
          setPsInfo(
            `${info.shellKind}: ${info.shellPath} (PS ${info.versionOutput})`,
          ),
      )
      .catch((err) => setPsInfo(String(err)));
  }, []);

  return (
    <div>
      <div className="panel">
        <h3 className="panel-title">PowerShell runner</h3>
        <p className="muted">{psInfo || "Detecting PowerShell..."}</p>
      </div>
      <div className="panel">
        <h3 className="panel-title">Application log</h3>
        <div className="log-list">
          {logs.map((entry) => (
            <div key={entry.id} className="log-entry">
              <span className="time">
                {new Date(entry.timestamp).toLocaleTimeString()}
              </span>
              <span className={`badge`}>{entry.level}</span>
              <pre style={{ margin: "0.35rem 0 0", whiteSpace: "pre-wrap" }}>
                {entry.message}
              </pre>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
