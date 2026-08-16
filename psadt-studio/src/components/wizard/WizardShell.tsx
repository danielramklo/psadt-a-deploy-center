import { useApp } from "../../store/AppContext";
import { NEXT_STEP_HINTS, WIZARD_STEPS, wizardStepIndex } from "../../wizard/steps";
import { WizardActionBar } from "./WizardActionBar";
import { StartStep } from "./steps/StartStep";
import { ImportStep } from "./steps/ImportStep";
import { AppInfoStep } from "./steps/AppInfoStep";
import { InstallationStep } from "./steps/InstallationStep";
import { CustomizationStep } from "./steps/CustomizationStep";
import { DetectionStep } from "./steps/DetectionStep";
import { PortalIconStep } from "./steps/PortalIconStep";
import { ReviewStep } from "./steps/ReviewStep";
import { DeploymentStep } from "./steps/DeploymentStep";
import { BuildStep } from "./steps/BuildStep";

function StepContent() {
  const { wizardStep } = useApp();
  switch (wizardStep) {
    case "start":
      return <StartStep />;
    case "import":
      return <ImportStep />;
    case "appInfo":
      return <AppInfoStep />;
    case "installation":
      return <InstallationStep />;
    case "customization":
      return <CustomizationStep />;
    case "detection":
      return <DetectionStep />;
    case "portalIcon":
      return <PortalIconStep />;
    case "review":
      return <ReviewStep />;
    case "deployment":
      return <DeploymentStep />;
    case "build":
      return <BuildStep />;
    default:
      return <StartStep />;
  }
}

export function WizardShell() {
  const {
    wizardStep,
    setWizardStep,
    setHomeView,
    setAdvancedMode,
    openPackage,
    savePackage,
    readyStatus,
    pkg,
  } = useApp();
  const currentIdx = wizardStepIndex(wizardStep);

  return (
    <div className="wizard-app wizard-app-scroll">
      <header className="wizard-header wizard-header-sticky">
        <div className="wizard-header-top">
          <div>
            <h1>PSADT Studio</h1>
            <p className="subtitle">PSAppDeployToolkit v4.1 — steg för steg</p>
          </div>
          <div className="wizard-header-actions">
            {readyStatus.ready && (
              <span className="status-pill ready">Klart att bygga</span>
            )}
            {!readyStatus.ready && readyStatus.missing.length > 0 && (
              <span className="status-pill pending">
                Saknas: {readyStatus.missing.join(", ")}
              </span>
            )}
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setHomeView("dashboard")}
            >
              Dashboard
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => openPackage()}>
              Öppna projekt
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => savePackage()}>
              Spara
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setAdvancedMode(true)}
            >
              Avancerat läge
            </button>
          </div>
        </div>
        <nav className="wizard-stepper" aria-label="Paketeringssteg">
          {WIZARD_STEPS.map((step, idx) => {
            const state =
              idx < currentIdx ? "done" : idx === currentIdx ? "current" : "upcoming";
            return (
              <button
                key={step.id}
                type="button"
                className={`stepper-item ${state}`}
                onClick={() => {
                  if (idx <= currentIdx + 1) setWizardStep(step.id);
                }}
                disabled={idx > currentIdx + 1}
                title={step.label}
              >
                <span className="stepper-num">{idx + 1}</span>
                <span className="stepper-label">{step.label}</span>
              </button>
            );
          })}
        </nav>
        <WizardActionBar />
      </header>

      <main className="wizard-page-content">
        {pkg.metadata.applicationName && wizardStep !== "start" && (
          <p className="package-context">
            Paket: <strong>{pkg.metadata.applicationName}</strong>
            {pkg.metadata.version && ` v${pkg.metadata.version}`}
            <span className="muted"> — {NEXT_STEP_HINTS[wizardStep]}</span>
          </p>
        )}
        <StepContent />
      </main>
    </div>
  );
}
