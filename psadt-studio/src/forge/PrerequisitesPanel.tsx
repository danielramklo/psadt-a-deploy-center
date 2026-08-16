import { useEffect, useState } from "react";
import { useSetup } from "../store/SetupContext";
import {
  installPsadtModule,
  installPrerequisite,
  downloadIntuneWinTool,
  downloadLatestPsadtTemplate,
  type PrerequisiteStatus,
} from "../services/tauriClient";
import { showToast, logButtonClick } from "../utils/toast";

function statusLabel(status: PrerequisiteStatus["status"]): string {
  switch (status) {
    case "ready":
      return "Ready";
    case "missing":
      return "Missing";
    case "outdated":
      return "Outdated";
    case "updateAvailable":
      return "Update Available";
    default:
      return status;
  }
}

function psErrorDetail(stderr: string, stdout: string): string {
  const text = (stderr || stdout).trim();
  if (!text) return "";
  const line = text.split(/\r?\n/).find((l) => l.trim()) ?? text;
  return line.length > 220 ? `${line.slice(0, 217)}…` : line;
}

const WINGET_PREREQS = new Set(["pwsh7", "sevenzip", "git"]);

export function PrerequisitesPanel() {
  const { prereqs, prereqLoading, refreshPrereqs, config, saveConfig } = useSetup();
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!prereqs) void refreshPrereqs();
  }, [prereqs, refreshPrereqs]);

  const runFix = async (item: PrerequisiteStatus) => {
    logButtonClick(`Prerequisite fix — ${item.id}`);
    setBusyId(item.id);
    try {
      if (item.id === "psadt_module") {
        showToast("Installing PSAppDeployToolkit from PowerShell Gallery…", "info");
        const r = await installPsadtModule();
        if (r.exitCode === 0 && r.stdout.includes("OK|")) {
          const version = r.stdout.split("OK|")[1]?.trim().split(/\r?\n/)[0] ?? "";
          showToast(
            version ? `PSAppDeployToolkit ${version} installed.` : "PSAppDeployToolkit installed.",
            "success",
          );
        } else {
          const detail = psErrorDetail(r.stderr, r.stdout);
          showToast(
            detail || `Install failed (exit ${r.exitCode}).`,
            "error",
          );
        }
      } else if (item.id === "psadt_template") {
        showToast("Downloading the latest official PSADT template…", "info");
        const r = await downloadLatestPsadtTemplate();
        showToast(
          r.success
            ? `PSADT template ${r.version} installed.`
            : `Template download failed: ${r.message}`,
          r.success ? "success" : "error",
        );
      } else if (item.id === "intunewinapputil") {
        showToast("Downloading Microsoft Win32 Content Prep Tool…", "info");
        const r = await downloadIntuneWinTool();
        if (r.success) {
          await saveConfig({ ...config, intuneWinAppUtilPath: r.path });
          showToast(`IntuneWinAppUtil.exe downloaded: ${r.path}`, "success");
        } else {
          showToast(r.message, "error");
        }
      } else if (WINGET_PREREQS.has(item.id)) {
        showToast(`Installing ${item.name} via Winget…`, "info");
        const r = await installPrerequisite(item.id);
        showToast(
          r.success ? r.message : r.message || "Install failed.",
          r.success ? "success" : "error",
        );
      }
      await refreshPrereqs();
    } catch (err) {
      showToast(String(err), "error");
    } finally {
      setBusyId(null);
    }
  };

  const showFixButton = (item: PrerequisiteStatus) =>
    item.fixAvailable && item.status !== "ready";

  return (
    <div className="panel">
      <div className="panel-head">
        <h3>Prerequisites</h3>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={prereqLoading}
          onClick={() => void refreshPrereqs()}
        >
          {prereqLoading ? "Checking…" : "Re-check"}
        </button>
      </div>
      <p className="muted">
        DeployCenter detects and can repair missing tools. Optional tools never block builds.
        Winget installs may take a few minutes.
      </p>
      {!prereqs ? (
        <p className="muted">{prereqLoading ? "Checking prerequisites…" : "Not checked yet."}</p>
      ) : (
        <div className="prereq-list">
          {prereqs.items.map((item) => (
            <div className="prereq-row" key={item.id}>
              <span className={`prereq-status ${item.status}`}>{statusLabel(item.status)}</span>
              <div className="prereq-main">
                <div className="prereq-name">
                  {item.name}
                  {item.required && <span className="muted"> (required)</span>}
                </div>
                <div className="prereq-detail">
                  {item.detail}
                  {item.path && <span className="mono"> · {item.path}</span>}
                </div>
              </div>
              {showFixButton(item) && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={busyId === item.id}
                  onClick={() => void runFix(item)}
                >
                  {busyId === item.id ? "Working…" : item.fixLabel || "Fix"}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
