import { open } from "@tauri-apps/plugin-dialog";
import { useApp } from "../store/AppContext";
import { usePackagingState } from "./usePackagingState";
import { PackagingInputForm } from "./components/PackagingInputForm";
import { PackagingAnalysisView } from "./components/PackagingAnalysisView";
import { PackagingSummary } from "./components/PackagingSummary";
import { exportPackagingArtifacts } from "../core/packaging/exportPackaging";
import { buildPackagingReportMarkdown } from "../core/packaging/report";
import { logButtonClick, showToast } from "../utils/toast";

export function PackagingApp() {
  const { setPackagingMode, setHomeView } = useApp();
  const state = usePackagingState();
  const {
    input,
    analysis,
    checklist,
    checklistState,
    setChecklistState,
    loadMonitorErpExample,
    reset,
  } = state;

  const hasInstaller = Boolean(input.installerFileName) && Boolean(input.appName.trim());

  const exitToDashboard = () => {
    setPackagingMode(false);
    setHomeView("dashboard");
  };

  const buildPackage = async () => {
    logButtonClick("Avancerad paketering — Bygg PSADT-paket");
    if (!hasInstaller) {
      showToast("Ange minst programnamn och installationsfil först.", "warn");
      return;
    }
    const folder = await open({ directory: true, multiple: false, title: "Välj målmapp" });
    if (!folder || typeof folder !== "string") return;
    try {
      const result = await exportPackagingArtifacts(folder, input, analysis, checklist);
      showToast(`Paketartefakter skapade (${result.files.length} filer).`, "success");
    } catch (err) {
      showToast(`Kunde inte skriva filer: ${err}`, "error");
    }
  };

  const copyReport = async () => {
    logButtonClick("Avancerad paketering — Kopiera rapport");
    const md = buildPackagingReportMarkdown(input, analysis, checklist);
    try {
      await navigator.clipboard.writeText(md);
      showToast("Paketeringsrapport kopierad som Markdown.", "success");
    } catch {
      showToast("Kunde inte kopiera rapporten.", "warn");
    }
  };

  return (
    <div className="pkg-app">
      <header className="pkg-topbar">
        <div className="pkg-topbar-left">
          <button type="button" className="btn-ghost" onClick={exitToDashboard}>
            ← Dashboard
          </button>
          <div className="pkg-title">
            <strong>Paketeringsanalys</strong>
            <span className="muted small">Avancerad paketering för Intune & SCCM</span>
          </div>
        </div>
        <div className="pkg-topbar-actions">
          <button type="button" className="btn btn-secondary" onClick={loadMonitorErpExample}>
            Ladda Monitor ERP-exempel
          </button>
          <button type="button" className="btn-ghost" onClick={reset}>
            Rensa
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => void copyReport()}>
            Kopiera rapport
          </button>
          <button type="button" className="btn btn-build" onClick={() => void buildPackage()}>
            Bygg PSADT-paket
          </button>
        </div>
      </header>

      <div className="pkg-layout">
        <div className="pkg-main">
          <PackagingInputForm state={state} />
          {hasInstaller ? (
            <PackagingAnalysisView input={input} analysis={analysis} />
          ) : (
            <div className="pkg-empty-analysis">
              <p className="muted">
                Ange programnamn och installationsfil — analysen uppdateras automatiskt.
              </p>
            </div>
          )}
        </div>
        <PackagingSummary
          analysis={analysis}
          checklist={checklist}
          checklistState={checklistState}
          setChecklistState={setChecklistState}
        />
      </div>
    </div>
  );
}
