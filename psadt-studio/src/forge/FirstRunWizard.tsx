import { useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { useSetup } from "../store/SetupContext";
import type { AppConfig } from "../services/tauriClient";
import { showToast } from "../utils/toast";

const DETECTION_MODES = [
  "Registry Tracking + Exact Version",
  "Registry Tracking + Minimum Version",
  "MSI ProductCode",
  "File Exists",
  "File Version",
  "Custom PowerShell",
];

const INSTALL_BEHAVIORS = ["System", "User"];
const RESTART_BEHAVIORS = ["Suppress", "Allow", "Force"];
const LANGUAGES = ["English"];

export function FirstRunWizard() {
  const { config, showFirstRun, saveConfig, dismissFirstRun } = useSetup();
  const [draft, setDraft] = useState<AppConfig>(config);
  const [saving, setSaving] = useState(false);

  if (!showFirstRun) return null;

  const set = <K extends keyof AppConfig>(key: K, value: AppConfig[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  const browse = async (key: keyof AppConfig, directory: boolean) => {
    const selected = await open({
      directory,
      multiple: false,
      filters: directory ? undefined : [{ name: "Executable", extensions: ["exe"] }],
    });
    if (selected && typeof selected === "string") set(key, selected as AppConfig[typeof key]);
  };

  const canSave = draft.companyName.trim() && draft.defaultOutputPath.trim();

  const finish = async () => {
    if (!canSave) {
      showToast("Company Name and Default Output Path are required.", "warn");
      return;
    }
    setSaving(true);
    try {
      await saveConfig({ ...draft, setupComplete: true });
      showToast("DeployCenter setup saved.", "success");
    } catch (err) {
      showToast(String(err), "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal first-run-modal">
        <h2>Welcome to DeployCenter</h2>
        <p className="lead">
          Let&apos;s set up machine-wide defaults. This is stored at{" "}
          <code className="inline-code">%ProgramData%\DeployCenter\config.json</code> and can be
          changed later in Settings.
        </p>

        <div className="form-grid">
          <label className="form-field">
            <span>Company Name *</span>
            <input
              value={draft.companyName}
              placeholder="Contoso"
              onChange={(e) => set("companyName", e.target.value)}
            />
          </label>
          <label className="form-field">
            <span>Author Name</span>
            <input
              value={draft.authorName}
              placeholder="IT Packaging Team"
              onChange={(e) => set("authorName", e.target.value)}
            />
          </label>
          <label className="form-field">
            <span>Default Repository Path</span>
            <div className="path-row">
              <input
                value={draft.defaultRepositoryPath}
                placeholder="D:\Packages"
                onChange={(e) => set("defaultRepositoryPath", e.target.value)}
              />
              <button type="button" className="btn btn-secondary" onClick={() => void browse("defaultRepositoryPath", true)}>
                Browse
              </button>
            </div>
          </label>
          <label className="form-field">
            <span>Default Output Path *</span>
            <div className="path-row">
              <input
                value={draft.defaultOutputPath}
                placeholder="D:\Packages\Output"
                onChange={(e) => set("defaultOutputPath", e.target.value)}
              />
              <button type="button" className="btn btn-secondary" onClick={() => void browse("defaultOutputPath", true)}>
                Browse
              </button>
            </div>
          </label>
          <label className="form-field">
            <span>PSADT Version Preference</span>
            <input
              value={draft.psadtVersionPreference}
              onChange={(e) => set("psadtVersionPreference", e.target.value)}
            />
          </label>
          <label className="form-field">
            <span>IntuneWinAppUtil Path</span>
            <div className="path-row">
              <input
                value={draft.intuneWinAppUtilPath}
                placeholder="C:\Tools\IntuneWinAppUtil.exe"
                onChange={(e) => set("intuneWinAppUtilPath", e.target.value)}
              />
              <button type="button" className="btn btn-secondary" onClick={() => void browse("intuneWinAppUtilPath", false)}>
                Browse
              </button>
            </div>
          </label>
          <label className="form-field">
            <span>Language</span>
            <select value={draft.language} onChange={(e) => set("language", e.target.value)}>
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <label className="form-field">
            <span>Default Detection Mode</span>
            <select
              value={draft.defaultDetectionMode}
              onChange={(e) => set("defaultDetectionMode", e.target.value)}
            >
              {DETECTION_MODES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>
          <label className="form-field">
            <span>Default Log Root</span>
            <input
              value={draft.defaultLogRoot}
              onChange={(e) => set("defaultLogRoot", e.target.value)}
            />
          </label>
          <label className="form-field">
            <span>Default Install Behavior</span>
            <select
              value={draft.defaultInstallBehavior}
              onChange={(e) => set("defaultInstallBehavior", e.target.value)}
            >
              {INSTALL_BEHAVIORS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </label>
          <label className="form-field">
            <span>Default Restart Behavior</span>
            <select
              value={draft.defaultRestartBehavior}
              onChange={(e) => set("defaultRestartBehavior", e.target.value)}
            >
              {RESTART_BEHAVIORS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={dismissFirstRun}>
            Skip for now
          </button>
          <button type="button" className="btn btn-primary" disabled={saving || !canSave} onClick={() => void finish()}>
            {saving ? "Saving…" : "Save & Continue"}
          </button>
        </div>
      </div>
    </div>
  );
}
