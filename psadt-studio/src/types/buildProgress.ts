export type StepStatus = "pending" | "running" | "done" | "error" | "warn";

export type BuildPhase = "idle" | "running" | "success" | "error" | "cancelled";

export interface BuildStepState {
  id: string;
  label: string;
  status: StepStatus;
}

export interface BuildPipelineResult {
  deploymentPath: string;
  projectRootPath?: string;
  packageBuildPath?: string;
  packageFolder?: string;
  intuneFolder?: string;
  intuneWinOutputPath?: string;
  intuneWinFilePath?: string;
  detectionScriptPath?: string;
  invokeAppDeployToolkitPath?: string;
  readmePath?: string;
  documentationPath?: string;
  dossierPath?: string;
  intuneInstallInfoPath?: string;
  readmeIntunePath?: string;
  intuneInstallCommandFilePath?: string;
  intuneUninstallCommandFilePath?: string;
  clientLogPath: string;
  packageName: string;
  version: string;
  buildTimeMs: number;
  detectionType: string;
  psadtVersion: string;
  log: string;
}

export interface BuildErrorInfo {
  stepId: string;
  stepLabel: string;
  message: string;
  recommendation: string;
}

export interface BuildProgressEvent {
  stepId: string;
  stepLabel: string;
  stepStatus: string;
  percent: number;
  message: string;
  logLine?: string;
  etaSeconds?: number;
  phase: string;
}

export interface BuildCompleteEvent {
  success: boolean;
  result?: BuildPipelineResult;
  error?: BuildErrorInfo;
}

export interface BuildProgressState {
  isOpen: boolean;
  phase: BuildPhase;
  percent: number;
  currentMessage: string;
  etaSeconds: number;
  steps: BuildStepState[];
  logLines: string[];
  result: BuildPipelineResult | null;
  error: BuildErrorInfo | null;
}

export function createInitialBuildProgress(): BuildProgressState {
  return {
    isOpen: false,
    phase: "idle",
    percent: 0,
    currentMessage: "",
    etaSeconds: 30,
    steps: [],
    logLines: [],
    result: null,
    error: null,
  };
}
