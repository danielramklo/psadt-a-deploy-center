import { useApp } from "../../store/AppContext";

export function BuildLogTab() {
  const { logs } = useApp();
  const relevant = logs.slice(0, 60);

  return (
    <div className="buildlog-tab">
      <section className="panel">
        <h3>Build Log</h3>
        {relevant.length === 0 ? (
          <p className="muted empty-hint">No log entries yet.</p>
        ) : (
          <div className="log-list">
            {relevant.map((l) => (
              <div key={l.id} className={`log-line ${l.level}`}>
                <span className="log-time">{l.timestamp.slice(11, 19)}</span>
                <span className={`log-level ${l.level}`}>{l.level}</span>
                <span className="log-msg">{l.message}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
