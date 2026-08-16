export type DeploymentPhase = "install" | "uninstall" | "repair";

export type PhaseGenerationMode = "automatic" | "manual";

export interface PhaseOverrideState {
  /** "automatic" = use generated code; "manual" = use the user's script. */
  mode: PhaseGenerationMode;
  /** The user-edited PowerShell for this phase (only used when mode==="manual"). */
  manualScript: string;
}

export interface DeploymentOverrides {
  install: PhaseOverrideState;
  uninstall: PhaseOverrideState;
  repair: PhaseOverrideState;
}

export function createEmptyPhaseOverride(): PhaseOverrideState {
  return { mode: "automatic", manualScript: "" };
}

export function createDefaultDeploymentOverrides(): DeploymentOverrides {
  return {
    install: createEmptyPhaseOverride(),
    uninstall: createEmptyPhaseOverride(),
    repair: createEmptyPhaseOverride(),
  };
}

export function normalizeDeploymentOverrides(
  value: Partial<DeploymentOverrides> | undefined,
): DeploymentOverrides {
  const base = createDefaultDeploymentOverrides();
  if (!value) return base;
  return {
    install: { ...base.install, ...value.install },
    uninstall: { ...base.uninstall, ...value.uninstall },
    repair: { ...base.repair, ...value.repair },
  };
}
