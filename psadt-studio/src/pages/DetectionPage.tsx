import { useApp } from "../store/AppContext";
import type { DetectionRule, DetectionRuleType } from "../types/detection";
import { LearnMore } from "../forge/LearnMore";

function createDetection(type: DetectionRuleType): DetectionRule {
  const base = {
    id: crypto.randomUUID(),
    label: type,
    enabled: true,
  };
  switch (type) {
    case "msiProductCode":
      return { ...base, type, productCode: "" };
    case "fileExists":
      return { ...base, type, path: "" };
    case "fileVersion":
      return { ...base, type, path: "", operator: "greaterThanOrEqual", version: "0.0.0.0" };
    case "registryKeyExists":
      return { ...base, type, key: "HKLM:\\Software\\" };
    case "registryValueEquals":
      return { ...base, type, key: "", name: "", expectedValue: "" };
    case "customScript":
      return { ...base, type, script: "exit 0" };
    default:
      return { ...base, type: "fileExists", path: "" };
  }
}

export function DetectionPage() {
  const { pkg, updatePackage, getDetectionScript } = useApp();
  if (!pkg) return null;

  const updateRule = (rule: DetectionRule) => {
    updatePackage((p) => ({
      ...p,
      detectionRules: p.detectionRules.map((r) => (r.id === rule.id ? rule : r)),
    }));
  };

  return (
    <div>
      <div className="panel">
        <h3 className="panel-title">Detection rules</h3>
        <p className="muted" style={{ marginTop: 0 }}>
          Version-aware detection prevents updates from being skipped. <LearnMore article="detection-explained" />
        </p>
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "1rem" }}>
          {(
            [
              "msiProductCode",
              "fileExists",
              "registryKeyExists",
              "customScript",
            ] as DetectionRuleType[]
          ).map((type) => (
            <button
              key={type}
              type="button"
              className="btn"
              onClick={() =>
                updatePackage((p) => ({
                  ...p,
                  detectionRules: [...p.detectionRules, createDetection(type)],
                }))
              }
            >
              + {type}
            </button>
          ))}
        </div>
        {pkg.detectionRules.map((rule) => (
          <div key={rule.id} className="panel" style={{ marginBottom: "0.5rem" }}>
            <div className="form-field">
              <label>Label</label>
              <input
                value={rule.label}
                onChange={(e) => updateRule({ ...rule, label: e.target.value })}
              />
            </div>
            {rule.type === "msiProductCode" && (
              <div className="form-field">
                <label>Product code</label>
                <input
                  value={rule.productCode}
                  onChange={(e) =>
                    updateRule({ ...rule, productCode: e.target.value })
                  }
                />
              </div>
            )}
            {rule.type === "fileExists" && (
              <div className="form-field">
                <label>File path</label>
                <input
                  value={rule.path}
                  onChange={(e) => updateRule({ ...rule, path: e.target.value })}
                />
              </div>
            )}
            <button
              type="button"
              className="btn btn-danger"
              onClick={() =>
                updatePackage((p) => ({
                  ...p,
                  detectionRules: p.detectionRules.filter((r) => r.id !== rule.id),
                }))
              }
            >
              Remove
            </button>
          </div>
        ))}
      </div>
      <div className="panel">
        <h3 className="panel-title">Intune detection script (preview)</h3>
        <pre className="code-preview">{getDetectionScript()}</pre>
      </div>
    </div>
  );
}
