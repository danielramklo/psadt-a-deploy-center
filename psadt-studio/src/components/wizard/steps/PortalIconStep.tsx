import { open } from "@tauri-apps/plugin-dialog";
import { useState } from "react";
import { IconImage } from "../../common/IconImage";
import { useApp } from "../../../store/AppContext";
import {
  applySelectedPortalIcon,
  findPortalIconSuggestions,
  packageMissingPortalIcon,
} from "../../../core/portalIconService";
import type { IconSuggestion } from "../../../services/tauriClient";
import { PORTAL_ICON_EXTENSIONS } from "../../../types/portalIcon";
import { logButtonClick, showToast } from "../../../utils/toast";

export function PortalIconStep() {
  const {
    pkg,
    updatePackage,
    syncPortalIconToLibrary,
  } = useApp();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<IconSuggestion[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const applyIcon = (portalIcon: typeof pkg.portalIcon) => {
    updatePackage((p) => ({ ...p, portalIcon }));
    void syncPortalIconToLibrary();
  };

  const pickIcon = async () => {
    logButtonClick("Company Portal Icon — Browse");
    const selected = await open({
      multiple: false,
      filters: [{ name: "Image", extensions: PORTAL_ICON_EXTENSIONS }],
    });
    if (!selected || typeof selected !== "string") return;
    const fileName = selected.split(/[/\\]/).pop() ?? "PortalIcon.png";
    applyIcon({ path: selected, fileName, suggestedFromSource: undefined });
    showToast(`Company Portal Icon selected: ${fileName}`, "success");
    setSuggestions([]);
    setMessage(null);
  };

  const findIcons = async () => {
    logButtonClick("Find Icon Automatically");
    setLoading(true);
    setSuggestions([]);
    setMessage(null);
    try {
      const result = await findPortalIconSuggestions(pkg);
      setSuggestions(result.suggestions);
      setMessage(result.message);
      if (result.suggestions.length === 0) {
        showToast(result.message, "warn");
      } else {
        showToast(result.message, "info");
      }
    } catch {
      setMessage(
        "No icon could be found automatically, but you can choose a file manually below.",
      );
      showToast(
        "No icon could be found automatically. Try browsing to a PNG.",
        "warn",
      );
    } finally {
      setLoading(false);
    }
  };

  const confirmSelection = async () => {
    const pick = suggestions.find((s) => s.id === selectedId);
    if (!pick) {
      showToast("Select an icon from the list first.", "warn");
      return;
    }
    try {
      const portalIcon = await applySelectedPortalIcon(pkg, pick);
      applyIcon(portalIcon);
      showToast(`Icon selected: ${pick.source}`, "success");
    } catch {
      showToast("Could not save the selected icon. Try another or browse manually.", "warn");
    }
  };

  const missing = packageMissingPortalIcon(pkg);

  return (
    <div className="wizard-step">
      <h2>Company Portal Icon</h2>
      <p className="lead">
        Icon for Microsoft Intune Company Portal and Configuration Manager Software Center — not
        the PSADT dialog branding (Settings → PSADT Branding).
      </p>

      {missing && (
        <div className="portal-icon-warning" role="status">
          Company Portal Icon is missing. The package will build, but Company Portal and
          Software Center look better with an icon (512×512 PNG recommended).
        </div>
      )}

      <div className="info-banner">
        Recommended: PNG 512×512, transparent background. Supported: PNG, JPG, ICO.
      </div>

      <div className="form-field">
        <label>Selected icon</label>
        <p className="muted">
          {pkg.portalIcon.path
            ? `${pkg.portalIcon.fileName} — ${pkg.portalIcon.path}`
            : "No icon selected (optional)"}
        </p>
        {pkg.portalIcon.path && (
          <IconImage
            path={pkg.portalIcon.path}
            className="pkg-icon"
            width={64}
            height={64}
            style={{ marginTop: "0.5rem" }}
          />
        )}
      </div>

      <div className="button-row">
        <button
          type="button"
          className="btn btn-primary"
          disabled={loading}
          onClick={() => void findIcons()}
        >
          {loading ? "Searching for icons…" : "Find Icon Automatically"}
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => void pickIcon()}>
          Browse…
        </button>
      </div>
      <p className="hint" style={{ marginTop: "0.4rem" }}>
        Search order: MSI → EXE → vendor website → favicon → Winget → GitHub releases → Microsoft
        Store. A missing icon only shows a warning and never blocks the build.
      </p>

      {message && (
        <p className="muted" style={{ marginTop: "0.75rem" }}>
          {message}
        </p>
      )}

      {suggestions.length > 0 && (
        <>
          <p className="dashboard-section-title" style={{ marginTop: "1rem" }}>
            Choose an icon
          </p>
          <div className="icon-suggestion-grid">
            {suggestions.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`icon-suggestion-card ${selectedId === s.id ? "selected" : ""}`}
                onClick={() => setSelectedId(s.id)}
              >
                <IconImage path={s.filePath} width={64} height={64} />
                <span>{s.source}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!selectedId}
            onClick={() => void confirmSelection()}
          >
            Use Selected Icon
          </button>
        </>
      )}
    </div>
  );
}
