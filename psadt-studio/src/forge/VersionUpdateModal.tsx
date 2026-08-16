import { useApp } from "../store/AppContext";

export function VersionUpdateModal() {
  const { versionUpdatePrompt, confirmVersionUpdate, dismissVersionUpdate } = useApp();

  if (!versionUpdatePrompt) return null;

  const { existingVersion, newVersion, applicationName } = versionUpdatePrompt;

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal-card">
        <h3>New version detected</h3>
        <p>
          <strong>{applicationName}</strong> already exists in the Package Library.
        </p>
        <dl className="result-dl version-update-dl">
          <dt>Existing Version</dt>
          <dd>{existingVersion || "—"}</dd>
          <dt>New Version</dt>
          <dd>{newVersion || "—"}</dd>
        </dl>
        <p className="muted">
          Create a package update? Detection settings, Arguments, Variables, Registry Tracking,
          Intune/SCCM settings, and Company Portal Icon will be reused.
        </p>
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={dismissVersionUpdate}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={() => void confirmVersionUpdate()}>
            Create Package Update
          </button>
        </div>
      </div>
    </div>
  );
}
