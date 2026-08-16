import { useMemo } from "react";
import { useApp } from "../../store/AppContext";
import { computeReadyScore, readyLevelClass } from "../../core/readyScore";
import { resolveDetectionDisplay } from "../../core/detectionLabel";
import { createRegistryDetectionRules } from "../../core/registryDetection";
import { Icon } from "../Icon";
import { showToast } from "../../utils/toast";

interface SmartFix {
  label: string;
  run: () => void;
}

export function HealthTab() {
  const { pkg, updatePackage, setDetailTab, buildIntuneWinForCurrent, openHelp, settings } =
    useApp();

  const result = useMemo(() => computeReadyScore(pkg), [pkg]);
  const detection = useMemo(() => resolveDetectionDisplay(pkg), [pkg]);
  const companyName = settings.companyName || pkg.registryTracking.companyName || "Company";

  const enableRegistryExactVersion = () => {
    const appName = pkg.metadata.applicationName || "Application";
    const version = pkg.metadata.version || "";
    const rules = createRegistryDetectionRules(companyName, appName, version, true);
    updatePackage((p) => ({
      ...p,
      registryTracking: { ...p.registryTracking, enabled: true, companyName, applicationName: appName },
      detectionRules: rules,
    }));
    showToast("Enabled Registry Tracking + Exact Version detection.", "success");
  };

  // Map failing checks to a Smart Fix action where one exists.
  const smartFix = (checkId: string): SmartFix | null => {
    switch (checkId) {
      case "registry":
      case "detection":
        if (!detection.versionAware || !pkg.registryTracking.enabled) {
          return { label: "Enable Registry Tracking + Exact Version", run: enableRegistryExactVersion };
        }
        return null;
      case "icon":
        return { label: "Configure Company Portal icon", run: () => setDetailTab("companyPortal") };
      case "intunewin":
        return { label: "Build IntuneWin", run: () => void buildIntuneWinForCurrent() };
      case "uninstall":
        return { label: "Configure uninstall", run: () => setDetailTab("arguments") };
      case "documentation":
        return { label: "Edit description", run: () => setDetailTab("companyPortal") };
      case "repair":
        return { label: "Configure repair", run: () => setDetailTab("arguments") };
      case "testing":
        return { label: "Open testing", run: () => setDetailTab("testing") };
      default:
        return null;
    }
  };

  return (
    <div className="health-tab">
      <div className="panel" style={{ padding: "1.25rem 1.4rem" }}>
        <h3 style={{ margin: "0 0 0.25rem" }}>Intune Ready Score</h3>
        <p className="muted" style={{ margin: 0 }}>
          How deployment-ready this package is.{" "}
          <button type="button" className="learn-more-link" onClick={() => openHelp("health-score")}>
            Learn more
          </button>
        </p>
        <div className="score-ring">
          <span className="score-number">{result.score}</span>
          <div>
            <span className={`score-badge ${readyLevelClass(result.level)}`}>{result.level}</span>
            <div className="muted" style={{ marginTop: "0.35rem", fontSize: "0.85rem" }}>
              Detection: {detection.method}
            </div>
          </div>
        </div>

        <div className="health-checks">
          {result.checks.map((check) => {
            const fix = check.passed ? null : smartFix(check.id);
            return (
              <div key={check.id} className="health-check-row">
                <span className={`check-icon ${check.passed ? "pass" : "fail"}`}>
                  <Icon name={check.passed ? "check" : "bolt"} size={16} />
                </span>
                <span className="health-check-label">
                  {check.label}
                  {!check.passed && <small>{check.hint}</small>}
                </span>
                {fix && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={fix.run}>
                    {fix.label}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
