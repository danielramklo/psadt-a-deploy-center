import { nextWizardStep } from "../../wizard/steps";
import type { WizardStep } from "../../wizard/steps";
import { logButtonClick, showToast } from "../../utils/toast";

interface Props {
  step: WizardStep;
  onBack?: () => void;
  onNext?: () => void;
  nextLabel?: string;
  nextDisabled?: boolean;
  showBack?: boolean;
}

export function WizardFooter({
  step,
  onBack,
  onNext,
  nextLabel,
  nextDisabled,
  showBack = true,
}: Props) {
  const isBuild = step === "build";
  const defaultNext = isBuild ? "Bygg PSADT v4-paket" : "Nästa";
  const hasNext = Boolean(nextWizardStep(step)) || isBuild;

  return (
    <footer className="wizard-footer">
      <div className="wizard-footer-inner">
        {showBack && onBack ? (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              logButtonClick("Tillbaka");
              onBack();
            }}
          >
            Tillbaka
          </button>
        ) : (
          <span />
        )}
        {hasNext && onNext && (
          <button
            type="button"
            className={`btn ${isBuild ? "btn-build" : "btn-primary"}`}
            onClick={() => {
              logButtonClick(nextLabel ?? defaultNext);
              if (isBuild) {
                showToast("Gå till Bygg-steget och tryck Bygg PSADT v4-paket.", "info");
              }
              onNext();
            }}
            disabled={nextDisabled}
          >
            {nextLabel ?? defaultNext}
          </button>
        )}
      </div>
    </footer>
  );
}
