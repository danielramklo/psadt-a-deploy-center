import { useEffect, useState } from "react";
import { useApp } from "../../store/AppContext";
import { prepareBuildArtifacts } from "../../core/buildPackage";
import { extractPsadtScriptSections } from "../../core/commandPreview";

type SectionKey = "install" | "uninstall" | "repair" | "registry" | "full";

const SECTIONS: { id: SectionKey; label: string }[] = [
  { id: "install", label: "Install" },
  { id: "uninstall", label: "Uninstall" },
  { id: "repair", label: "Repair" },
  { id: "registry", label: "Registry Tracking" },
  { id: "full", label: "Full Script" },
];

export function ViewPsadtCodeModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { pkg, settings } = useApp();
  const [section, setSection] = useState<SectionKey>("install");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sections, setSections] = useState<ReturnType<typeof extractPsadtScriptSections> | null>(
    null,
  );

  useEffect(() => {
    if (!open) {
      setSections(null);
      setError("");
      return;
    }
    let active = true;
    setLoading(true);
    void prepareBuildArtifacts(pkg, settings)
      .then((artifacts) => {
        if (!active) return;
        setSections(extractPsadtScriptSections(artifacts.invokeAppDeployScript));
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
  }, [open, pkg, settings]);

  if (!open) return null;

  const body = sections ? sections[section] : "";

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal psadt-code-modal">
        <h2>Generated PSADT Code</h2>
        <p className="lead muted">
          Preview of <code className="inline-code">Invoke-AppDeployToolkit.ps1</code> as it will be
          written on build.
        </p>

        <div className="psadt-code-tabs">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`psadt-code-tab ${section === s.id ? "active" : ""}`}
              onClick={() => setSection(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>

        {loading && (
          <div className="analyze-loading">
            <span className="btn-spinner" aria-hidden /> Generating preview…
          </div>
        )}
        {error && <div className="alert error">{error}</div>}
        {!loading && !error && sections && (
          <pre className="psadt-code-body">{body || "No content for this section."}</pre>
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
