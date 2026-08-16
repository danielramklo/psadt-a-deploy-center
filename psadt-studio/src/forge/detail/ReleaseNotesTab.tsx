import { useApp } from "../../store/AppContext";

export function ReleaseNotesTab() {
  const { pkg, openHelp } = useApp();
  const notes = [...(pkg.releaseNotes ?? [])].reverse();

  return (
    <div className="release-notes-tab">
      <p className="page-help">
        Release history for this package. A new entry is generated on every build, and a
        CHANGELOG-PACKAGE.md file is written into the package folder.{" "}
        <button type="button" className="learn-more-link" onClick={() => openHelp("new-version")}>
          Learn more
        </button>
      </p>

      {notes.length === 0 ? (
        <p className="muted empty-hint">
          No release notes yet. Build the package to record the first entry.
        </p>
      ) : (
        notes.map((note) => (
          <section key={note.id} className="panel changelog-entry" style={{ borderTop: "none" }}>
            <div className="changelog-version">
              <h4>Version {note.packageVersion}</h4>
              <span className="muted">{note.buildDate.slice(0, 10)}</span>
            </div>
            <p className="muted" style={{ marginTop: 0 }}>
              Built with PSADT - A Deploy Center {note.appVersion}
            </p>
            <ul>
              {note.changes.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
            <div className="release-flags">
              {note.installerChanged && <span className="status-pill info">Installer changed</span>}
              {note.productCodeChanged && <span className="status-pill info">ProductCode changed</span>}
              {note.detectionChanged && <span className="status-pill info">Detection updated</span>}
              {note.argumentsChanged && <span className="status-pill info">Arguments changed</span>}
              {note.intuneWinRebuilt && <span className="status-pill ok">IntuneWin rebuilt</span>}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
