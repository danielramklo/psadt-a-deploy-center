import { open } from "@tauri-apps/plugin-dialog";
import { useApp } from "../../../store/AppContext";
import { FileDropZone } from "../FileDropZone";
import { WizardFooter } from "../WizardFooter";

export function StartStep() {
  const {
    startPackageMode,
    importMsiFromPath,
    importExeFromPath,
    setWizardStep,
    setPackagingMode,
    goNext,
  } = useApp();

  const handlePaths = async (paths: string[]) => {
    const path = paths[0];
    if (!path) return;
    const lower = path.toLowerCase();
    if (lower.endsWith(".msi") || lower.endsWith(".msp")) {
      await importMsiFromPath(path);
    } else if (lower.endsWith(".exe")) {
      await importExeFromPath(path);
      setWizardStep("appInfo");
    }
  };

  const browseMsi = async () => {
    const selected = await open({
      multiple: false,
      filters: [{ name: "Windows Installer", extensions: ["msi", "msp"] }],
    });
    if (selected && typeof selected === "string") {
      await importMsiFromPath(selected);
    }
  };

  return (
    <div className="wizard-step">
      <h2>Vad vill du paketera?</h2>
      <p className="lead">
        Dra in en fil eller välj typ — appen fyller i så mycket som möjligt automatiskt.
      </p>

      <div className="choice-cards">
        <button
          type="button"
          className="choice-card"
          onClick={() => {
            startPackageMode("msi");
            setWizardStep("import");
          }}
        >
          <span className="choice-icon">📦</span>
          <strong>MSI-paket</strong>
          <span className="muted">Auto-läs ProductName, version, ProductCode</span>
        </button>
        <button
          type="button"
          className="choice-card"
          onClick={() => {
            startPackageMode("exe");
            setWizardStep("import");
          }}
        >
          <span className="choice-icon">⚙</span>
          <strong>EXE-installation</strong>
          <span className="muted">Start-ADTProcess med tysta parametrar</span>
        </button>
        <button
          type="button"
          className="choice-card"
          onClick={() => startPackageMode("advanced")}
        >
          <span className="choice-icon">◇</span>
          <strong>Avancerat paket</strong>
          <span className="muted">Full action builder och teknisk vy</span>
        </button>
        <button
          type="button"
          className="choice-card"
          onClick={() => setPackagingMode(true)}
        >
          <span className="choice-icon">🧭</span>
          <strong>Paketeringsanalys</strong>
          <span className="muted">
            Komplex paketering: licens, UNC, kontext, Intune/SCCM
          </span>
        </button>
      </div>

      <FileDropZone
        label="Dra in en MSI eller EXE här för att börja"
        hint="Vi analyserar filen och fyller i paketdata automatiskt"
        onFiles={(paths) => void handlePaths(paths)}
      >
        <button type="button" className="btn btn-secondary" onClick={() => void browseMsi()}>
          Bläddra efter MSI
        </button>
      </FileDropZone>

      <WizardFooter
        step="start"
        showBack={false}
        onNext={goNext}
        nextLabel="Hoppa över till import"
      />
    </div>
  );
}
