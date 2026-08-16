import { useEffect, useMemo, useState } from "react";
import { useSetup } from "../store/SetupContext";
import { useApp } from "../store/AppContext";
import { APP_VERSION, APP_NAME } from "../version";
import { getChangelogEntry } from "../help/changelog";

export function WhatsNewModal() {
  const { config, configLoaded, saveConfig } = useSetup();
  const { openHelp } = useApp();
  const [open, setOpen] = useState(false);

  const entry = useMemo(() => getChangelogEntry(APP_VERSION), []);

  useEffect(() => {
    if (!configLoaded) return;
    const lastSeen = config.lastSeenVersion ?? "";

    // Brand new install (no last seen version): record silently, the first-run
    // wizard already greets the user. Don't show "What's new".
    if (!lastSeen) {
      void saveConfig({ ...config, lastSeenVersion: APP_VERSION });
      return;
    }

    // Version changed since last run → show the dialog.
    if (lastSeen !== APP_VERSION) {
      setOpen(true);
    }
  }, [configLoaded]); // eslint-disable-line react-hooks/exhaustive-deps

  const dismiss = () => {
    setOpen(false);
    void saveConfig({ ...config, lastSeenVersion: APP_VERSION });
  };

  if (!open) return null;

  const highlightSections = (entry?.sections ?? []).filter(
    (s) => /add|change|fix/i.test(s.title) && s.items.length > 0,
  );

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal-card whatsnew-card">
        <h3>What's new in {APP_NAME} {APP_VERSION}</h3>
        {highlightSections.length === 0 ? (
          <p className="muted">This release includes general improvements and fixes.</p>
        ) : (
          highlightSections.map((sec) => (
            <div key={sec.title} className="whatsnew-section">
              <div className="whatsnew-section-title">{sec.title}</div>
              <ul>
                {sec.items.slice(0, 6).map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          ))
        )}
        <div className="modal-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              dismiss();
              openHelp("changelog");
            }}
          >
            View full changelog
          </button>
          <button type="button" className="btn btn-primary" onClick={dismiss}>
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
