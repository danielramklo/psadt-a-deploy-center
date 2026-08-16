import { useMemo, useState } from "react";
import { useApp } from "../../store/AppContext";
import { suggestPhaseScript } from "../../core/codeGenerator";
import {
  validateGeneratedScript,
  type ValidationResult,
} from "../../core/validation/psadtValidation";
import type { PackageAction } from "../../types/actions";
import type {
  DeploymentPhase,
  PhaseOverrideState,
} from "../../types/deploymentOverrides";
import { showToast } from "../../utils/toast";

const PHASES: { phase: DeploymentPhase; title: string; hint: string }[] = [
  {
    phase: "install",
    title: "Installation",
    hint: "Körs i Install-ADTDeployment.",
  },
  {
    phase: "uninstall",
    title: "Avinstallation",
    hint: "Körs i Uninstall-ADTDeployment.",
  },
  {
    phase: "repair",
    title: "Reparation",
    hint: "Körs i Repair-ADTDeployment.",
  },
];

function actionsForPhase(
  pkg: ReturnType<typeof useApp>["pkg"],
  phase: DeploymentPhase,
): PackageAction[] {
  if (phase === "install") return pkg.installActions;
  if (phase === "uninstall") return pkg.uninstallActions;
  return pkg.repairActions;
}

function PhaseCard({ phase, title, hint }: { phase: DeploymentPhase; title: string; hint: string }) {
  const { pkg, updatePackage } = useApp();
  const override: PhaseOverrideState = pkg.deploymentOverrides[phase];
  const actions = actionsForPhase(pkg, phase);
  const suggested = useMemo(
    () => suggestPhaseScript(phase, actions),
    [phase, actions],
  );
  const isManual = override.mode === "manual";
  const shownScript = isManual ? override.manualScript : suggested;
  const [validation, setValidation] = useState<ValidationResult | null>(null);

  const repairEnabled = phase !== "repair" || pkg.customization.enableRepair;

  const setOverride = (next: Partial<PhaseOverrideState>) => {
    updatePackage((p) => ({
      ...p,
      deploymentOverrides: {
        ...p.deploymentOverrides,
        [phase]: { ...p.deploymentOverrides[phase], ...next },
      },
    }));
  };

  const enableManual = () => {
    setOverride({
      mode: "manual",
      manualScript: override.manualScript.trim() || suggested,
    });
    setValidation(null);
  };

  const resetToSuggested = () => {
    setOverride({ mode: "automatic", manualScript: "" });
    setValidation(null);
    showToast(`${title}: återställd till automatiskt förslag.`, "info");
  };

  const validate = () => {
    const result = validateGeneratedScript(shownScript, {
      expectSilent: pkg.metadata.installBehavior === "System",
    });
    setValidation(result);
    if (result.valid && result.warnings.length === 0) {
      showToast(`${title}: validerat utan anmärkningar.`, "success");
    } else if (!result.valid) {
      showToast(`${title}: ${result.errors.length} fel hittades.`, "error");
    } else {
      showToast(`${title}: ${result.warnings.length} varning(ar).`, "info");
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shownScript);
      showToast("Kommando kopierat.", "success");
    } catch {
      showToast("Kunde inte kopiera.", "error");
    }
  };

  const toggleRepair = () => {
    updatePackage((p) => ({
      ...p,
      customization: {
        ...p.customization,
        enableRepair: !p.customization.enableRepair,
      },
    }));
  };

  const statusBadge = isManual ? (
    <span className="da-badge da-badge-manual">Manuellt ändrat</span>
  ) : (
    <span className="da-badge da-badge-auto">Automatiskt förslag</span>
  );

  return (
    <div className={`da-card${repairEnabled ? "" : " da-card-disabled"}`}>
      <div className="da-card-head">
        <div>
          <h3>{title}</h3>
          <p className="da-hint">{hint}</p>
        </div>
        <div className="da-head-right">
          {statusBadge}
          {phase === "repair" && (
            <label className="da-toggle">
              <input
                type="checkbox"
                checked={pkg.customization.enableRepair}
                onChange={toggleRepair}
              />{" "}
              Inkludera
            </label>
          )}
        </div>
      </div>

      {repairEnabled && (
        <>
          <label className="da-label">
            Genererad PSADT v4.1.x-kod
          </label>
          {isManual ? (
            <textarea
              className="da-code-edit"
              value={override.manualScript}
              spellCheck={false}
              onChange={(e) => setOverride({ manualScript: e.target.value })}
              rows={Math.min(14, Math.max(4, override.manualScript.split("\n").length + 1))}
            />
          ) : (
            <pre className="da-code-view">{suggested || "# Ingen action konfigurerad."}</pre>
          )}

          <div className="da-actions">
            {!isManual ? (
              <button type="button" className="btn btn-secondary" onClick={enableManual}>
                Redigera manuellt
              </button>
            ) : (
              <button type="button" className="btn btn-secondary" onClick={resetToSuggested}>
                Återställ automatiskt förslag
              </button>
            )}
            <button type="button" className="btn btn-secondary" onClick={validate}>
              Validera
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => void copy()}>
              Kopiera
            </button>
          </div>

          {validation && (
            <div className="da-validation">
              {validation.findings.length === 0 ? (
                <p className="da-ok">✓ Inga problem hittades.</p>
              ) : (
                <ul>
                  {validation.findings.map((f, i) => (
                    <li key={i} className={f.severity === "error" ? "da-err" : "da-warn"}>
                      {f.severity === "error" ? "✗" : "!"}{" "}
                      {f.line ? `Rad ${f.line}: ` : ""}
                      {f.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function DeploymentActionsEditor() {
  return (
    <div className="da-editor">
      <div className="da-context">
        <ContextSelector />
      </div>
      {PHASES.map((p) => (
        <PhaseCard key={p.phase} {...p} />
      ))}
    </div>
  );
}

function ContextSelector() {
  const { pkg, updatePackage } = useApp();
  const ctx = pkg.metadata.installBehavior;
  const setCtx = (value: "System" | "User") => {
    updatePackage((p) => ({
      ...p,
      metadata: { ...p.metadata, installBehavior: value },
    }));
  };
  return (
    <div className="da-context-inner">
      <label className="da-label">Installationskontext</label>
      <div className="da-segmented">
        <button
          type="button"
          className={ctx === "System" ? "active" : ""}
          onClick={() => setCtx("System")}
        >
          System / Device
        </button>
        <button
          type="button"
          className={ctx === "User" ? "active" : ""}
          onClick={() => setCtx("User")}
        >
          User
        </button>
      </div>
      {ctx === "User" ? (
        <p className="da-hint da-warn">
          User-kontext: data hamnar under användarprofilen, detection kan inte ligga i HKLM,
          och Intune-tilldelningen måste vara User-context.
        </p>
      ) : (
        <p className="da-hint">
          System/Device-kontext: rekommenderat för de flesta Intune/Configuration Manager-paket.
        </p>
      )}
    </div>
  );
}
