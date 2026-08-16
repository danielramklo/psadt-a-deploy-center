import { useApp } from "../store/AppContext";
import { ConfirmScriptModal } from "../components/common/ConfirmScriptModal";
import { logButtonClick, showToast } from "../utils/toast";

export function BuildPage() {
  const {
    pkg,
    validationIssues,
    exportPsadtPackage,
    runBuild,
    setPendingScript,
    pendingScript,
    openFinishedPackage,
  } = useApp();

  if (!pkg) return null;

  const requestExport = () => {
    logButtonClick("Generate PSADT Package");
    setPendingScript(
      [
        "# PSADT Studio export",
        "Kopiera PSADT v4-mall till output",
        "Patcha Invoke-AppDeployToolkit.ps1",
        "Kopiera filer till Files\\",
        "Skriv manifest till SupportFiles\\package.psadtstudio.json",
      ].join("\n"),
    );
  };

  return (
    <div>
      <div className="panel">
        <h3 className="panel-title">Build & export</h3>
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          <button type="button" className="btn btn-primary" onClick={requestExport}>
            Exportera PSADT v4-paket
          </button>
          <button
            type="button"
            className="btn btn-build"
            onClick={() => {
              logButtonClick("Bygg PSADT v4-paket (avancerat)");
              showToast("Startar build…");
              void runBuild();
            }}
          >
            Bygg PSADT v4-paket
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void openFinishedPackage()}
          >
            Gå till ditt färdiga paket
          </button>
          <button
            type="button"
            className="btn"
            onClick={() =>
              showToast("Den här funktionen är inte implementerad ännu", "warn")
            }
          >
            Validera paket
          </button>
          <button
            type="button"
            className="btn"
            onClick={() =>
              showToast("Den här funktionen är inte implementerad ännu", "warn")
            }
          >
            Bygg IntuneWin
          </button>
        </div>
        <p className="muted" style={{ marginTop: "0.75rem" }}>
          Bygget kopierar officiella PSADT v4-mallen, uppdaterar{" "}
          <code>Invoke-AppDeployToolkit.ps1</code> och lägger manifest i{" "}
          <code>SupportFiles\package.psadtstudio.json</code>. Ingen PSADTStudio-mapp
          skapas i output.
        </p>
      </div>

      <div className="panel">
        <h3 className="panel-title">Validation</h3>
        {validationIssues.length === 0 ? (
          <p className="muted">No validation issues.</p>
        ) : (
          <ul>
            {validationIssues.map((v) => (
              <li key={v.id} className={v.severity}>
                {v.message}
              </li>
            ))}
          </ul>
        )}
      </div>

      {pendingScript && (
        <ConfirmScriptModal
          title="Bekräfta export av PSADT-paket"
          onConfirm={() => exportPsadtPackage(true)}
        />
      )}
    </div>
  );
}
