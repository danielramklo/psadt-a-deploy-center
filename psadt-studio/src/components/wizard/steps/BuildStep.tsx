import { useApp } from "../../../store/AppContext";
import type { ChecklistStatus } from "../../../core/buildChecklist";
import { packageMissingPortalIcon } from "../../../core/portalIconService";

function StatusIcon({ status }: { status: ChecklistStatus }) {
  if (status === "ok") return <span className="check-icon ok">✓</span>;
  if (status === "warn") return <span className="check-icon warn">!</span>;
  return <span className="check-icon error">✕</span>;
}

export function BuildStep() {
  const {
    pkg,
    buildChecklist,
    canBuild,
    buildBlockers,
    openFinishedPackage,
    lastExportPath,
    setWizardStep,
  } = useApp();

  return (
    <div className="wizard-step">
      <h2>Bygg PSADT v4-paket</h2>
      <p className="lead">
        Kontrollera checklistan och starta bygget. Du får en tydlig progress-vy med
        logg i realtid.
      </p>

      {packageMissingPortalIcon(pkg) && (
        <div className="portal-icon-warning" role="status">
          Portalikon saknas. Paketet fungerar, men Company Portal och Software Center ser
          bättre ut med en ikon.
        </div>
      )}

      <ul className="build-checklist">
        {buildChecklist.map((item) => (
          <li key={item.id} className={`check-item ${item.status}`}>
            <StatusIcon status={item.status} />
            <div>
              <strong>{item.label}</strong>
              <span className="muted">{item.detail}</span>
            </div>
          </li>
        ))}
      </ul>

      {!canBuild && buildBlockers.length > 0 && (
        <div className="build-alert error">
          <strong>Bygg-knappen är inaktiverad tills detta är åtgärdat:</strong>
          <ul>
            {buildBlockers.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
          {!pkg.metadata.outputFolder.trim() && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setWizardStep("appInfo")}
            >
              Välj output-mapp
            </button>
          )}
        </div>
      )}

      {!canBuild && (
        <p className="muted" style={{ marginTop: "1rem" }}>
          Fyll i obligatoriska fält (röda punkter i listan ovan), eller använd knappen Bygg
          paket i verktygsfältet när checklistan är grön.
        </p>
      )}
      {(lastExportPath || pkg.lastExportPath) && (
        <button
          type="button"
          className="btn btn-secondary"
          style={{ marginTop: "1rem" }}
          onClick={() => void openFinishedPackage()}
        >
          Gå till ditt färdiga paket
        </button>
      )}
    </div>
  );
}
