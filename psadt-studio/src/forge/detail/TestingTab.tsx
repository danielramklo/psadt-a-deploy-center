import { useApp } from "../../store/AppContext";
import { TESTING_STEPS, type TestStepStatus } from "../../types/package";
import { showToast } from "../../utils/toast";

const STATUS_OPTIONS: { value: TestStepStatus; label: string }[] = [
  { value: "notStarted", label: "Not started" },
  { value: "passed", label: "Passed" },
  { value: "failed", label: "Failed" },
  { value: "skipped", label: "Skipped" },
];

export function TestingTab() {
  const { pkg, updatePackage, savePackage } = useApp();
  const steps = pkg.testing?.steps ?? {};
  const repairEnabled = pkg.arguments.repair.enabled;

  const setStatus = (id: string, status: TestStepStatus) => {
    updatePackage((p) => ({
      ...p,
      testing: {
        steps: { ...(p.testing?.steps ?? {}), [id]: status },
        notes: p.testing?.notes ?? "",
      },
    }));
  };

  const setNotes = (notes: string) => {
    updatePackage((p) => ({
      ...p,
      testing: { steps: p.testing?.steps ?? {}, notes },
    }));
  };

  const save = async () => {
    try {
      await savePackage();
      showToast("Testing status saved to deploycenter.json.", "success");
    } catch (err) {
      showToast(String(err), "error");
    }
  };

  return (
    <div className="tab-pane">
      <h3>Testing &amp; Staged Rollout</h3>
      <p className="muted">
        Track validation across the recommended rollout stages. Status is saved in{" "}
        <code className="inline-code">deploycenter.json</code>.
      </p>

      <div className="testing-list">
        {TESTING_STEPS.map((step, idx) => {
          const disabled = step.id === "repair" && !repairEnabled;
          const status = (steps[step.id] ?? (disabled ? "skipped" : "notStarted")) as TestStepStatus;
          return (
            <div className={`testing-row ${disabled ? "disabled" : ""}`} key={step.id}>
              <span className="testing-step-num">{idx + 1}</span>
              <div className="testing-main">
                <div className="testing-label">
                  {step.label}
                  <span className={`testing-pill ${status}`}>
                    {STATUS_OPTIONS.find((o) => o.value === status)?.label}
                  </span>
                </div>
                <div className="muted">{step.hint}</div>
              </div>
              <select
                value={status}
                disabled={disabled}
                onChange={(e) => setStatus(step.id, e.target.value as TestStepStatus)}
              >
                {STATUS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          );
        })}
      </div>

      <label className="form-field">
        <span>Notes</span>
        <textarea
          rows={3}
          value={pkg.testing?.notes ?? ""}
          placeholder="Findings, exit codes, environment details…"
          onChange={(e) => setNotes(e.target.value)}
        />
      </label>

      <button type="button" className="btn btn-primary" onClick={() => void save()}>
        Save Testing Status
      </button>
    </div>
  );
}
