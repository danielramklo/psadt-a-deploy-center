import { NEXT_STEP_HINTS } from "../../wizard/steps";
import type { WizardStep } from "../../wizard/steps";

export function NextStepCard({ step }: { step: WizardStep }) {
  return (
    <aside className="next-step-card">
      <h4>Nästa steg</h4>
      <p>{NEXT_STEP_HINTS[step]}</p>
    </aside>
  );
}
