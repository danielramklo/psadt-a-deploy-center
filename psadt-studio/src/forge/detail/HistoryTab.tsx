import { useApp } from "../../store/AppContext";

function fmtDuration(ms: number): string {
  if (!ms) return "—";
  const s = Math.round(ms / 100) / 10;
  return `${s}s`;
}

export function HistoryTab() {
  const { pkg } = useApp();
  const history = [...pkg.buildHistory].reverse();

  if (history.length === 0) {
    return <p className="muted empty-hint">No build history yet.</p>;
  }

  return (
    <div className="history-tab">
      <div className="forge-table-wrap panel">
        <table className="forge-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Version</th>
              <th>Status</th>
              <th>Time</th>
              <th>PSADT</th>
              <th>Output</th>
              <th>IntuneWin</th>
              <th>Errors/Warnings</th>
            </tr>
          </thead>
          <tbody>
            {history.map((h) => (
              <tr key={h.id}>
                <td>{h.buildDate.replace("T", " ").slice(0, 19)}</td>
                <td>{h.version || "—"}</td>
                <td>
                  <span
                    className={`status-pill ${
                      h.status === "success" ? "ok" : h.status === "failed" ? "err" : "warn"
                    }`}
                  >
                    {h.status}
                  </span>
                </td>
                <td>{fmtDuration(h.durationMs)}</td>
                <td>{h.psadtVersion}</td>
                <td className="truncate" title={h.outputFolder}>
                  {h.outputFolder || "—"}
                </td>
                <td className="truncate" title={h.intuneWinPath}>
                  {h.intuneWinPath ? "Yes" : "—"}
                </td>
                <td>
                  {h.errors.length > 0 && <div className="err-text">{h.errors.join("; ")}</div>}
                  {h.warnings.length > 0 && <div className="warn-text">{h.warnings.join("; ")}</div>}
                  {h.errors.length === 0 && h.warnings.length === 0 && "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
