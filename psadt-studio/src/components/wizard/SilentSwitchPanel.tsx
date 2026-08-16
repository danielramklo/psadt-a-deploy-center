import { useState } from "react";
import { useApp } from "../../store/AppContext";
import { testSilentInstall } from "../../services/tauriClient";
import type { SilentSwitchVerificationResult } from "../../core/silentSwitch/types";
import { logButtonClick, showToast } from "../../utils/toast";

interface Props {
  verification: SilentSwitchVerificationResult;
  filePath: string;
  onApplySwitch: (switches: string) => void;
  onVerificationUpdate: (v: SilentSwitchVerificationResult) => void;
}

function levelClass(level: string): string {
  if (level === "Verified") return "analysis-confidence high";
  if (level === "Likely") return "analysis-confidence medium";
  return "analysis-confidence low";
}

function verifyBadge(level: string): { label: string; cls: string } {
  if (level === "Verified") return { label: "Verified", cls: "verified" };
  if (level === "Likely") return { label: "Likely Correct", cls: "likely" };
  return { label: "Unverified", cls: "unverified" };
}

const VERIFIED_SOURCES = [
  "silentinstallhq.com",
  "advancedinstaller.com",
  "manageengine.com",
];

export function SilentSwitchPanel({
  verification,
  filePath,
  onApplySwitch,
  onVerificationUpdate,
}: Props) {
  const { updatePackage, pkg } = useApp();
  const [testing, setTesting] = useState(false);
  const [customSwitch, setCustomSwitch] = useState(verification.suggestedSwitch);

  const runTest = async () => {
    const sw = customSwitch.trim();
    if (!sw) {
      showToast("Enter a silent switch to test.", "warn");
      return;
    }
    logButtonClick("Verify silent switch");
    setTesting(true);
    showToast("Running test installation in the background (45s timeout)…", "info");
    try {
      const result = await testSilentInstall(filePath, sw, 45);
      const updated: SilentSwitchVerificationResult = {
        ...verification,
        suggestedSwitch: sw,
        localTestResult: result.outcome,
        localTestMessage: result.message,
        verificationLevel:
          result.outcome === "Success"
            ? "Verified"
            : result.outcome === "Warning"
              ? "Likely"
              : "Unverified",
        confidenceLabel:
          result.outcome === "Success"
            ? "Verified"
            : result.outcome === "Warning"
              ? "Likely correct"
              : "Manual testing recommended",
        confidencePercent:
          result.outcome === "Success" ? 99 : result.outcome === "Warning" ? 70 : 25,
        notes: result.message,
      };
      onVerificationUpdate(updated);
      updatePackage((p) => ({ ...p, silentSwitchVerification: updated }));
      showToast(result.message, result.outcome === "Success" ? "success" : "warn");
    } catch {
      showToast(
        "Test run could not be completed. Check the path and permissions.",
        "error",
      );
    } finally {
      setTesting(false);
    }
  };

  const badge = verifyBadge(verification.verificationLevel);

  return (
    <div className="found-box silent-switch-panel">
      <h3>Silent Switch Verification</h3>
      <p className="muted small">
        <span className={`verify-badge ${badge.cls}`}>{badge.label}</span>
        {verification.webVerified
          ? " Verified against a trusted source."
          : " Not web-verified — based on local rules. Verify manually before production."}
      </p>

      <dl className="meta-dl">
        <dt>Installer type</dt>
        <dd>
          {verification.installerType}
          <span className={`analysis-confidence ${verification.installerTypeConfidence.toLowerCase()}`}>
            {" "}
            ({verification.installerTypeConfidence})
          </span>
        </dd>
        <dt>Switch</dt>
        <dd className="mono">{verification.suggestedSwitch || "—"}</dd>
        <dt>Confidence</dt>
        <dd>
          <span className={levelClass(verification.verificationLevel)}>
            {verification.confidenceLabel} ({verification.confidencePercent}%)
          </span>
        </dd>
        <dt>Source</dt>
        <dd>{verification.source}</dd>
        {verification.webVerified && <dt>Verified via</dt>}
        {verification.webVerified && <dd>{verification.source}</dd>}
      </dl>

      <details className="details-block">
        <summary>Verification sources</summary>
        <ul className="check-list">
          {VERIFIED_SOURCES.map((s) => (
            <li key={s} className="small muted">
              {s}
            </li>
          ))}
        </ul>
      </details>

      {verification.detectionSignals.length > 0 && (
        <details className="details-block">
          <summary>Detection signals</summary>
          <ul className="check-list">
            {verification.detectionSignals.map((s) => (
              <li key={s} className="small muted">
                {s}
              </li>
            ))}
          </ul>
        </details>
      )}

      <p className="muted small">{verification.notes}</p>

      {verification.verificationLevel === "Unverified" && (
        <div className="portal-icon-warning">
          Silent switch could not be verified. Manual testing is recommended.
        </div>
      )}

      {verification.localTestResult && (
        <div
          className={`build-alert ${
            verification.localTestResult === "Success"
              ? "success"
              : verification.localTestResult === "Warning"
                ? "info"
                : "error"
          }`}
        >
          <strong>Test run: {verification.localTestResult}</strong>
          <p className="build-message">{verification.localTestMessage}</p>
        </div>
      )}

      <div className="form-field">
        <label>Edit silent switch</label>
        <input
          value={customSwitch}
          onChange={(e) => setCustomSwitch(e.target.value)}
          className="mono"
          placeholder="Not verified — enter switch manually"
        />
      </div>

      <div className="button-row">
        {verification.sourceUrl && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              void import("@tauri-apps/plugin-opener").then(({ openUrl }) =>
                openUrl(verification.sourceUrl!),
              );
            }}
          >
            View Source
          </button>
        )}
        <button
          type="button"
          className="btn btn-secondary"
          disabled={testing}
          onClick={() => void runTest()}
        >
          {testing ? "Testing…" : "Verify Silent Switch"}
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            onApplySwitch(customSwitch.trim());
            showToast("Silent switch applied to install action.", "success");
          }}
          disabled={!customSwitch.trim()}
        >
          Use This Switch
        </button>
      </div>

      {verification.alternatives.length > 0 && (
        <>
          <p className="dashboard-section-title">Try alternatives</p>
          <div className="chip-row">
            {verification.alternatives.map((alt) => (
              <button
                key={`${alt.switches}-${alt.source}`}
                type="button"
                className="filter-chip"
                onClick={() => {
                  setCustomSwitch(alt.switches);
                  showToast(`Alternative: ${alt.switches}`, "info");
                }}
              >
                {alt.switches} ({alt.source})
              </button>
            ))}
          </div>
        </>
      )}

      {pkg.sourceFiles[0]?.path && (
        <p className="hint muted">
          The test run starts the EXE with the selected arguments. Cancel if this is a production
          installer on a shared machine.
        </p>
      )}
    </div>
  );
}
