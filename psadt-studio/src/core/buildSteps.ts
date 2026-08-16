import type { StepStatus } from "../types/buildProgress";

export interface BuildStepDefinition {
  id: string;
  label: string;
}

export const BUILD_PIPELINE_STEPS: BuildStepDefinition[] = [
  { id: "validate_config", label: "Preparing package" },
  { id: "ensure_template", label: "Preparing PSADT v4 template" },
  { id: "read_metadata", label: "Reading package metadata" },
  { id: "copy_template", label: "Generating PSADT script" },
  { id: "generate_scripts", label: "Writing registry tracking" },
  { id: "apply_branding", label: "Applying branding" },
  { id: "generate_detection", label: "Generating detection script" },
  { id: "finalize_package", label: "Creating package & documentation" },
  { id: "final_validation", label: "Validating package" },
  { id: "complete", label: "Finalizing" },
];

export function createInitialBuildSteps(): {
  id: string;
  label: string;
  status: StepStatus;
}[] {
  return BUILD_PIPELINE_STEPS.map((s) => ({
    ...s,
    status: "pending" as StepStatus,
  }));
}
