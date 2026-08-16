import { useApp } from "../../store/AppContext";
import {
  getNextButtonLabel,
  getSkipTarget,
  nextWizardStep,
  prevWizardStep,
} from "../../wizard/steps";
import { logButtonClick, showToast } from "../../utils/toast";

export function WizardActionBar() {
  const {
    wizardStep,
    setWizardStep,
    goNext,
    goBack,
    savePackage,
    runBuild,
    canBuild,
    isBuilding,
    readyStatus,
    pkg,
  } = useApp();

  const prev = prevWizardStep(wizardStep);
  const next = nextWizardStep(wizardStep);
  const skipTarget = getSkipTarget(wizardStep);
  const nextLabel = getNextButtonLabel(wizardStep);
  const onBuildStep = wizardStep === "build";

  const handleNext = () => {
    logButtonClick(nextLabel);
    if (wizardStep === "import" && !pkg.sourceFiles.length) {
      showToast("Importera en MSI eller EXE först.", "warn");
      return;
    }
    goNext();
  };

  const handleBuild = () => {
    logButtonClick("Bygg paket");
    if (onBuildStep) {
      void runBuild();
      return;
    }
    setWizardStep("build");
    showToast("Gå till Bygg-steget och starta bygget.", "info");
  };

  const handleSkip = () => {
    if (!skipTarget) return;
    logButtonClick("Hoppa över");
    setWizardStep(skipTarget);
    showToast("Steget hoppades över.", "info");
  };

  return (
    <div className="wizard-action-bar" role="toolbar" aria-label="Paketeringsåtgärder">
      <div className="wizard-action-bar-left">
        {prev && (
          <button type="button" className="btn btn-secondary" onClick={goBack}>
            Tillbaka
          </button>
        )}
        {skipTarget && (
          <button type="button" className="btn btn-ghost" onClick={handleSkip}>
            Hoppa över
          </button>
        )}
      </div>
      <div className="wizard-action-bar-center">
        {!readyStatus.ready && readyStatus.missing.length > 0 && wizardStep !== "build" && (
          <span className="action-bar-hint muted small">
            Saknas: {readyStatus.missing.join(", ")}
          </span>
        )}
      </div>
      <div className="wizard-action-bar-right">
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => {
            logButtonClick("Spara");
            void savePackage();
          }}
        >
          Spara
        </button>
        <button
          type="button"
          className={`btn ${onBuildStep ? "btn-build" : "btn-secondary"} ${isBuilding ? "loading" : ""}`}
          disabled={!canBuild || isBuilding}
          onClick={handleBuild}
          title={!canBuild ? "Åtgärda checklistan på Bygg-steget" : undefined}
        >
          {isBuilding && <span className="btn-spinner" aria-hidden />}
          {onBuildStep && isBuilding ? "Bygger…" : "Bygg paket"}
        </button>
        {next && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleNext}
            disabled={wizardStep === "import" && !pkg.sourceFiles.length}
          >
            {nextLabel}
          </button>
        )}
      </div>
    </div>
  );
}
