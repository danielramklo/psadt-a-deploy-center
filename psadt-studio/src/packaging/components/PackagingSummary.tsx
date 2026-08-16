import type {
  PackagingAnalysis,
  PackagingChecklistItem,
} from "../../types/packagingAnalysis";
import type { ChecklistState } from "../../core/packaging/checklist";

function confidenceBadge(c: PackagingAnalysis["contextConfidence"]): string {
  switch (c) {
    case "vendor-confirmed":
      return "source-badge vendor";
    case "external-confirmed":
      return "source-badge external";
    case "generic":
      return "source-badge generic";
    default:
      return "source-badge uncertain";
  }
}

export function PackagingSummary({
  analysis,
  checklist,
  checklistState,
  setChecklistState,
}: {
  analysis: PackagingAnalysis;
  checklist: PackagingChecklistItem[];
  checklistState: ChecklistState;
  setChecklistState: (updater: (s: ChecklistState) => ChecklistState) => void;
}) {
  const okCount = checklist.filter((c) => c.status === "ok").length;

  return (
    <aside className="pkg-summary">
      <h3>Rekommenderat</h3>
      <div className="pkg-reco-grid">
        <RecoBadge label="Körkontext" value={analysis.recommendedContext.toUpperCase()} />
        <RecoBadge
          label="Modell"
          value={analysis.recommendedScope === "machine" ? "Per-machine" : "Per-user"}
        />
        <RecoBadge label="Typ" value={analysis.installerType.toUpperCase()} />
      </div>
      <p className="pkg-reco-source">
        <span className={confidenceBadge(analysis.contextConfidence)}>
          {analysis.contextConfidence}
        </span>
      </p>

      {analysis.recommendedStagingPath && (
        <div className="pkg-reco-staging">
          <span className="muted small">Lokal staging</span>
          <code>{analysis.recommendedStagingPath}</code>
        </div>
      )}

      <h3 style={{ marginTop: "1.25rem" }}>
        Checklista <span className="muted small">({okCount}/{checklist.length})</span>
      </h3>
      <ul className="pkg-checklist">
        {checklist.map((c) => (
          <li key={c.id} className={`pkg-check-item ${c.status}`}>
            <span className="pkg-check-dot" aria-hidden>
              {c.status === "ok" ? "✓" : c.status === "warn" ? "!" : "○"}
            </span>
            <div>
              <span className="pkg-check-label">{c.label}</span>
              <span className="pkg-check-detail">{c.detail}</span>
            </div>
          </li>
        ))}
      </ul>

      <div className="pkg-manual-checks">
        <label className="pkg-check small">
          <input
            type="checkbox"
            checked={checklistState.sandboxTested ?? false}
            onChange={(e) =>
              setChecklistState((s) => ({ ...s, sandboxTested: e.target.checked }))
            }
          />
          <span>Testat i Windows Sandbox</span>
        </label>
        <label className="pkg-check small">
          <input
            type="checkbox"
            checked={checklistState.logsChecked ?? false}
            onChange={(e) =>
              setChecklistState((s) => ({ ...s, logsChecked: e.target.checked }))
            }
          />
          <span>Loggar kontrollerade</span>
        </label>
        <label className="pkg-check small">
          <input
            type="checkbox"
            checked={checklistState.uninstallVerified ?? false}
            onChange={(e) =>
              setChecklistState((s) => ({ ...s, uninstallVerified: e.target.checked }))
            }
          />
          <span>Uninstall verifierad</span>
        </label>
      </div>
    </aside>
  );
}

function RecoBadge({ label, value }: { label: string; value: string }) {
  return (
    <div className="pkg-reco-badge">
      <span className="pkg-reco-label">{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
