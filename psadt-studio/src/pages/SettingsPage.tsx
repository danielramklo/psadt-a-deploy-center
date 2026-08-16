import { useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useApp } from "../store/AppContext";
import { BRANDING_IMAGE_EXTENSIONS } from "../types/branding";
import { ensurePsadtTemplate, checkPsadtUpdate } from "../services/tauriClient";
import type { UpdateCheckResult } from "../services/tauriClient";
import { logButtonClick, showToast } from "../utils/toast";
import {
  APP_NAME,
  APP_VERSION,
  APP_TAGLINE,
  APP_BUILD_DATE,
  APP_BUILD_CHANNEL,
  APP_AUTHOR,
  APP_AUTHOR_URL,
  PSADT_DOCS_URL,
} from "../version";
import { SETTINGS_CATEGORIES, type SettingsCategory } from "../navigation";
import { useSetup } from "../store/SetupContext";
import { PrerequisitesPanel } from "../forge/PrerequisitesPanel";
import { exportBackup, importBackup } from "../services/backup";
import { openPathSafely } from "../utils/safeOpen";

const BUNDLED_PSADT_VERSION = "4.1.8";

export function SettingsPage() {
  const { settings, updateSettings, updatePackage, pkg, openHelp, refreshLibrary } = useApp();
  const { config, saveConfig, openFirstRun, setupComplete } = useSetup();
  const [category, setCategory] = useState<SettingsCategory>("general");
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);

  const runBackupExport = async () => {
    logButtonClick("Export backup");
    setBackupBusy(true);
    try {
      const dest = await exportBackup();
      if (dest) showToast(`Backup exported to ${dest}`, "success");
    } catch (err) {
      showToast(String(err), "error");
    } finally {
      setBackupBusy(false);
    }
  };

  const runBackupImport = async () => {
    logButtonClick("Import backup");
    setBackupBusy(true);
    try {
      const result = await importBackup();
      if (result) {
        showToast(
          `Backup restored: configuration${result.configRestored ? " ✓" : ""}, ${result.packagesRestored} package(s).`,
          "success",
        );
        await refreshLibrary();
      }
    } catch (err) {
      showToast(String(err), "error");
    } finally {
      setBackupBusy(false);
    }
  };

  const intuneUtilStatus = settings.intuneWinAppUtilPath?.trim()
    ? "Configured"
    : "Not configured";

  const runUpdateCheck = async () => {
    logButtonClick("Check for PSADT updates");
    setCheckingUpdate(true);
    setUpdateResult(null);
    showToast("Checking for the latest PSADT v4 release…", "info");
    try {
      const result = await checkPsadtUpdate(BUNDLED_PSADT_VERSION);
      setUpdateResult(result);
      showToast(result.message, result.updateAvailable ? "warn" : "success");
    } catch (err) {
      showToast(String(err), "error");
    } finally {
      setCheckingUpdate(false);
    }
  };

  const browse = async (
    key: "psadtModulePath" | "intuneWinAppUtilPath" | "defaultOutputFolder" | "repositoryRoot",
    directory = false,
  ) => {
    logButtonClick(`Settings — Browse ${key}`);
    showToast("Opening file picker…");
    const selected = await open({
      directory,
      multiple: false,
      filters: directory
        ? undefined
        : [{ name: "Executable", extensions: ["exe", "psd1", "psm1"] }],
    });
    if (selected && typeof selected === "string") {
      updateSettings((s) => ({ ...s, [key]: selected }));
      showToast("Path updated.", "success");
      if (pkg && key === "psadtModulePath") {
        updatePackage((p) => ({
          ...p,
          buildSettings: { ...p.buildSettings, psadtModulePath: selected },
        }));
      }
      if (pkg && key === "intuneWinAppUtilPath") {
        updatePackage((p) => ({
          ...p,
          buildSettings: { ...p.buildSettings, intuneWinAppUtilPath: selected },
        }));
      }
      if (key === "intuneWinAppUtilPath") {
        void saveConfig({ ...config, intuneWinAppUtilPath: selected });
      }
      if (key === "defaultOutputFolder") {
        void saveConfig({ ...config, defaultOutputPath: selected });
      }
      if (key === "repositoryRoot") {
        void saveConfig({ ...config, defaultRepositoryPath: selected });
      }
      if (pkg && key === "defaultOutputFolder") {
        updatePackage((p) => ({
          ...p,
          metadata: { ...p.metadata, outputFolder: selected },
        }));
      }
    }
  };

  const browseBranding = async (
    key: "companyLogoPath" | "appIconPath" | "bannerClassicPath",
  ) => {
    logButtonClick(`PSADT Branding — ${key}`);
    const selected = await open({
      multiple: false,
      filters: [{ name: "Image", extensions: BRANDING_IMAGE_EXTENSIONS }],
    });
    if (selected && typeof selected === "string") {
      updateSettings((s) => ({
        ...s,
        psadtBranding: { ...s.psadtBranding, [key]: selected },
      }));
      showToast("Branding file saved.", "success");
    }
  };

  const downloadTemplate = async () => {
    logButtonClick("Download PSADT template");
    showToast("Downloading PSADT v4 template (4.1.8)…");
    try {
      const path = await ensurePsadtTemplate();
      showToast(`Template ready: ${path}`, "success");
    } catch (err) {
      showToast(String(err), "error");
    }
  };

  return (
    <div className="settings-layout">
      <nav className="settings-nav" aria-label="Settings categories">
        {SETTINGS_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`settings-nav-item ${category === c.id ? "active" : ""}`}
            onClick={() => setCategory(c.id)}
          >
            {c.label}
          </button>
        ))}
      </nav>

      <div className="settings-panel panel">
        {category === "general" && (
          <>
            <h3 className="panel-title">General</h3>
            <div className="version-box">
              <div>
                <div className="version-name">{APP_NAME}</div>
                <div className="version-num">
                  Version {APP_VERSION} · {APP_BUILD_CHANNEL}
                </div>
                <p className="muted">{APP_TAGLINE}</p>
                <div className="about-links" style={{ marginTop: "0.5rem" }}>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCategory("about")}>
                    About
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => openHelp("changelog")}>
                    View changelog
                  </button>
                </div>
              </div>
              <span className="status-pill ok">Current</span>
            </div>

            <h4>Machine Configuration</h4>
            <p className="muted">
              Stored at{" "}
              <code className="inline-code">%ProgramData%\\PSADT-A-Deploy-Center\\config.json</code>.
              {setupComplete ? " Setup complete." : " Setup incomplete."}
            </p>
            <div className="form-grid">
              <label className="form-field">
                <span>Author Name</span>
                <input
                  value={config.authorName}
                  onChange={(e) => void saveConfig({ ...config, authorName: e.target.value })}
                />
              </label>
              <label className="form-field">
                <span>Default Repository Path</span>
                <input
                  value={config.defaultRepositoryPath}
                  onChange={(e) => void saveConfig({ ...config, defaultRepositoryPath: e.target.value })}
                />
              </label>
              <label className="form-field">
                <span>Default Detection Mode</span>
                <input
                  value={config.defaultDetectionMode}
                  onChange={(e) => void saveConfig({ ...config, defaultDetectionMode: e.target.value })}
                />
              </label>
              <label className="form-field">
                <span>Default Log Root</span>
                <input
                  value={config.defaultLogRoot}
                  onChange={(e) => void saveConfig({ ...config, defaultLogRoot: e.target.value })}
                />
              </label>
              <label className="form-field">
                <span>Default Install Behavior</span>
                <select
                  value={config.defaultInstallBehavior}
                  onChange={(e) => void saveConfig({ ...config, defaultInstallBehavior: e.target.value })}
                >
                  <option value="System">System</option>
                  <option value="User">User</option>
                </select>
              </label>
              <label className="form-field">
                <span>Default Restart Behavior</span>
                <select
                  value={config.defaultRestartBehavior}
                  onChange={(e) => void saveConfig({ ...config, defaultRestartBehavior: e.target.value })}
                >
                  <option value="Suppress">Suppress</option>
                  <option value="Allow">Allow</option>
                  <option value="Force">Force</option>
                </select>
              </label>
            </div>
            <button type="button" className="btn btn-secondary" onClick={openFirstRun}>
              Open Setup Wizard
            </button>
            <div className="form-field">
              <label>Company Name (Registry Tracking, logs)</label>
              <input
                value={settings.companyName}
                onChange={(e) =>
                  updateSettings((s) => ({ ...s, companyName: e.target.value }))
                }
                placeholder="Ramklo"
              />
            </div>
            <div className="form-field">
              <label>Default Output Folder</label>
              <div className="path-row">
                <input
                  value={settings.defaultOutputFolder}
                  onChange={(e) =>
                    updateSettings((s) => ({ ...s, defaultOutputFolder: e.target.value }))
                  }
                />
                <button type="button" className="btn btn-secondary" onClick={() => void browse("defaultOutputFolder", true)}>
                  Browse
                </button>
              </div>
            </div>
            <div className="form-field">
              <label>Confirm before PowerShell execution</label>
              <select
                value={settings.confirmBeforePowerShell ? "yes" : "no"}
                onChange={(e) =>
                  updateSettings((s) => ({
                    ...s,
                    confirmBeforePowerShell: e.target.value === "yes",
                  }))
                }
              >
                <option value="yes">Yes (recommended)</option>
                <option value="no">No</option>
              </select>
            </div>
          </>
        )}

        {category === "appearance" && (
          <>
            <h3 className="panel-title">Appearance</h3>
            <p className="muted">
              PSADT - A Deploy Center follows your Windows 11 personalization settings. Dark mode
              uses a professional enterprise palette inspired by Windows 11 and the
              PSAppDeployToolkit website.
            </p>

            <div className="appearance-section">
              <h4>Theme</h4>
              <div className="appearance-options">
                {[
                  { id: "system", label: "Use Windows setting" },
                  { id: "light", label: "Light" },
                  { id: "dark", label: "Dark" },
                ].map((option) => (
                  <label key={option.id} className="radio-row appearance-option">
                    <input
                      type="radio"
                      name="appearance"
                      checked={(config.appearance || "system") === option.id}
                      onChange={() => void saveConfig({ ...config, appearance: option.id })}
                    />
                    <span>{option.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="appearance-section">
              <h4>Accent color</h4>
              <div className="appearance-options">
                {[
                  { id: "windows", label: "Use Windows accent color" },
                  { id: "psadt", label: "Use PSADT blue" },
                  { id: "custom", label: "Custom color" },
                ].map((option) => (
                  <label key={option.id} className="radio-row appearance-option">
                    <input
                      type="radio"
                      name="accentMode"
                      checked={(config.accentMode || "windows") === option.id}
                      onChange={() => void saveConfig({ ...config, accentMode: option.id })}
                    />
                    <span>{option.label}</span>
                  </label>
                ))}
              </div>
              {(config.accentMode || "windows") === "custom" && (
                <div className="accent-swatch-row">
                  <input
                    type="color"
                    value={config.customAccent || "#28A9E0"}
                    onChange={(e) =>
                      void saveConfig({ ...config, customAccent: e.target.value })
                    }
                  />
                  <span className="muted">{config.customAccent || "#28A9E0"}</span>
                </div>
              )}
            </div>

            <div className="appearance-section">
              <h4>Window</h4>
              <div className="appearance-checks">
                <label className="appearance-check">
                  <input
                    type="checkbox"
                    checked={config.accentOnTitleBar !== false}
                    onChange={(e) =>
                      void saveConfig({ ...config, accentOnTitleBar: e.target.checked })
                    }
                  />
                  <span>Use accent color on title bar and borders</span>
                </label>
                <label className="appearance-check">
                  <input
                    type="checkbox"
                    checked={Boolean(config.compactMode)}
                    onChange={(e) =>
                      void saveConfig({ ...config, compactMode: e.target.checked })
                    }
                  />
                  <span>Use compact mode</span>
                </label>
              </div>
              <p className="theme-restart-hint">
                Theme and accent changes apply immediately. If the native title bar does not
                update, restart the app to fully apply Windows theme changes.
              </p>
            </div>
          </>
        )}

        {category === "repository" && (
          <>
            <h3 className="panel-title">Repository</h3>
            <p className="muted">
              Default repository root for package discovery. Structure:{" "}
              <code className="inline-code">RepositoryRoot\Vendor\Application\Version</code>
            </p>
            <div className="path-row">
              <input
                value={settings.repositoryRoot}
                placeholder="D:\Packages"
                onChange={(e) =>
                  updateSettings((s) => ({ ...s, repositoryRoot: e.target.value }))
                }
              />
              <button type="button" className="btn btn-secondary" onClick={() => void browse("repositoryRoot", true)}>
                Browse
              </button>
            </div>
          </>
        )}

        {category === "psadt" && (
          <>
            <h3 className="panel-title">PSADT</h3>
            <div className="form-field">
              <label>PSAppDeployToolkit Module Path</label>
              <div className="path-row">
                <input
                  value={settings.psadtModulePath}
                  onChange={(e) =>
                    updateSettings((s) => ({ ...s, psadtModulePath: e.target.value }))
                  }
                  placeholder="C:\Program Files\PSAppDeployToolkit\PSAppDeployToolkit.psd1"
                />
                <button type="button" className="btn btn-secondary" onClick={() => void browse("psadtModulePath")}>
                  Browse
                </button>
              </div>
            </div>
            <p className="muted">
              Template is downloaded to %ProgramData%\DeployCenter\Templates\PSAppDeployToolkit_Template_v4
            </p>
            <button type="button" className="btn btn-primary" onClick={() => void downloadTemplate()}>
              Download PSADT v4 Template (4.1.8)
            </button>

            <h4>Updates</h4>
            <div className="version-box">
              <div>
                <div className="version-name">PSAppDeployToolkit</div>
                <div className="version-num">Bundled version {BUNDLED_PSADT_VERSION}</div>
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={checkingUpdate}
                onClick={() => void runUpdateCheck()}
              >
                {checkingUpdate ? "Checking…" : "Check for Updates"}
              </button>
            </div>
            {updateResult && (
              <div
                className={`build-alert ${
                  !updateResult.success
                    ? "error"
                    : updateResult.updateAvailable
                      ? "info"
                      : "success"
                }`}
              >
                <strong>{updateResult.message}</strong>
                {updateResult.success && (
                  <p className="build-message">
                    Latest release: {updateResult.latestVersion || "—"}
                  </p>
                )}
                {updateResult.releaseNotes && (
                  <p className="muted small">{updateResult.releaseNotes}</p>
                )}
                {updateResult.releaseUrl && (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => void openUrl(updateResult.releaseUrl)}
                  >
                    View Release
                  </button>
                )}
              </div>
            )}
          </>
        )}

        {category === "intune" && (
          <>
            <h3 className="panel-title">Intune</h3>
            <div className="form-field">
              <label>IntuneWinAppUtil.exe</label>
              <div className="path-row">
                <input
                  value={settings.intuneWinAppUtilPath}
                  onChange={(e) => {
                    const v = e.target.value;
                    updateSettings((s) => ({ ...s, intuneWinAppUtilPath: v }));
                    void saveConfig({ ...config, intuneWinAppUtilPath: v });
                  }}
                />
                <button type="button" className="btn btn-secondary" onClick={() => void browse("intuneWinAppUtilPath")}>
                  Browse
                </button>
              </div>
            </div>
            <h4>Microsoft Graph (planned)</h4>
            <p className="muted">Future automatic publishing to Intune. Not enabled in this version.</p>
            <div className="form-field">
              <label>Tenant ID</label>
              <input
                value={settings.intuneGraph?.tenantId ?? ""}
                onChange={(e) =>
                  updateSettings((s) => ({
                    ...s,
                    intuneGraph: { ...s.intuneGraph, tenantId: e.target.value },
                  }))
                }
              />
            </div>
            <div className="form-field">
              <label>Client ID</label>
              <input
                value={settings.intuneGraph?.clientId ?? ""}
                onChange={(e) =>
                  updateSettings((s) => ({
                    ...s,
                    intuneGraph: { ...s.intuneGraph, clientId: e.target.value },
                  }))
                }
              />
            </div>
          </>
        )}

        {category === "branding" && (
          <>
            <h3 className="panel-title">Branding</h3>
            <p className="muted">
              Global PSADT dialog branding. Copied to Assets\ when new packages are built.
            </p>
            {(["companyLogoPath", "bannerClassicPath", "appIconPath"] as const).map((key) => (
              <div className="form-field" key={key}>
                <label>{key.replace("Path", "")}</label>
                <div className="path-row">
                  <input value={settings.psadtBranding[key]} readOnly />
                  <button type="button" className="btn btn-secondary" onClick={() => void browseBranding(key)}>
                    Browse
                  </button>
                </div>
              </div>
            ))}
            <div className="form-field">
              <label>Dialog Theme</label>
              <input
                value={settings.psadtBranding.dialogTheme}
                onChange={(e) =>
                  updateSettings((s) => ({
                    ...s,
                    psadtBranding: { ...s.psadtBranding, dialogTheme: e.target.value },
                  }))
                }
              />
            </div>
          </>
        )}

        {category === "advanced" && (
          <>
            <h3 className="panel-title">Advanced</h3>
            <PrerequisitesPanel />
            {settings.recentPackages.length > 0 ? (
              <>
                <h4>Recent Packages</h4>
                <ul>
                  {settings.recentPackages.map((r) => (
                    <li key={r.path} className="muted">
                      {r.applicationName} — {r.path}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="muted">No recent packages.</p>
            )}
            <p className="hint">
              Package projects are stored as <code className="inline-code">deploycenter.json</code> in each
              package folder.
            </p>
          </>
        )}

        {category === "backup" && (
          <>
            <h3 className="panel-title">Backup &amp; Restore</h3>
            <p className="muted">
              Export your configuration and package library to a single file, then restore it on
              another admin workstation.
            </p>
            <p className="hint">
              The backup includes machine-wide settings (<code className="inline-code">config.json</code>),
              repository and app preferences, and the package library index. It does not copy the
              package folders themselves — keep those on your repository share.
            </p>
            <div className="about-links">
              <button
                type="button"
                className="btn btn-primary"
                disabled={backupBusy}
                onClick={() => void runBackupExport()}
              >
                {backupBusy ? "Working…" : "Export backup…"}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={backupBusy}
                onClick={() => void runBackupImport()}
              >
                {backupBusy ? "Working…" : "Import backup…"}
              </button>
            </div>
          </>
        )}

        {category === "about" && (
          <>
            <h3 className="panel-title">About</h3>
            <p className="muted">{APP_TAGLINE}</p>
            <dl className="about-grid">
              <dt>Product</dt>
              <dd>{APP_NAME}</dd>
              <dt>Version</dt>
              <dd>{APP_VERSION}</dd>
              <dt>Build date</dt>
              <dd>{APP_BUILD_DATE}</dd>
              <dt>Build channel</dt>
              <dd>{APP_BUILD_CHANNEL}</dd>
              <dt>Author</dt>
              <dd>{APP_AUTHOR}</dd>
              <dt>Company</dt>
              <dd>{config.companyName?.trim() || "—"}</dd>
              <dt>Repository path</dt>
              <dd>{config.defaultRepositoryPath?.trim() || "—"}</dd>
              <dt>PSADT version</dt>
              <dd>{config.psadtVersionPreference || BUNDLED_PSADT_VERSION}</dd>
              <dt>IntuneWinAppUtil</dt>
              <dd>{intuneUtilStatus}</dd>
              <dt>License</dt>
              <dd>Proprietary</dd>
            </dl>

            <div className="about-links">
              <button type="button" className="btn btn-secondary" onClick={() => openHelp("changelog")}>
                Changelog
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => openHelp("getting-started")}>
                Help
              </button>
              {config.defaultRepositoryPath?.trim() && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() =>
                    void openPathSafely(config.defaultRepositoryPath, "folder", "Open Repository")
                  }
                >
                  Open repository folder
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => void openUrl(PSADT_DOCS_URL)}
              >
                PSAppDeployToolkit docs
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => void openUrl(APP_AUTHOR_URL)}
              >
                {APP_AUTHOR_URL.replace(/^https?:\/\//, "")}
              </button>
            </div>

            <div className="update-panel">
              <h4 style={{ margin: "0 0 0.4rem" }}>App updates</h4>
              <p className="muted" style={{ margin: 0 }}>
                Current version: <strong>{APP_VERSION}</strong> · Channel: {APP_BUILD_CHANNEL}
              </p>
              <p className="hint">Update checking is not configured yet.</p>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() =>
                  showToast("Update checking is not configured yet.", "info")
                }
              >
                Check for updates
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
