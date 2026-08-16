export type InstallerFramework =
  | "Inno Setup"
  | "NSIS"
  | "InstallShield"
  | "WiX Burn"
  | "Squirrel"
  | "Advanced Installer"
  | "MSI wrapper"
  | "ClickOnce"
  | "Custom bootstrapper"
  | "Unknown";

export type DetectionConfidence = "High" | "Medium" | "Low";

export type VerificationLevel = "Verified" | "Likely" | "Unverified";

export interface SilentSwitchAlternative {
  switches: string;
  source: string;
  sourceUrl?: string;
}

export interface SilentSwitchVerificationResult {
  installerType: InstallerFramework;
  installerTypeConfidence: DetectionConfidence;
  detectionSignals: string[];
  suggestedSwitch: string;
  verificationLevel: VerificationLevel;
  confidencePercent: number;
  confidenceLabel: string;
  source: string;
  sourceUrl?: string;
  alternatives: SilentSwitchAlternative[];
  notes: string;
  localRuleMatch: boolean;
  cacheHit: boolean;
  webVerified: boolean;
  localTestResult?: "Success" | "Warning" | "Failed" | null;
  localTestMessage?: string;
}

export interface InstallerDetectionPayload {
  installerType: string;
  confidence: DetectionConfidence;
  signals: string[];
  peStrings: string[];
}

export interface WebSilentVerifyPayload {
  matched: boolean;
  extractedSwitches: string[];
  source: string;
  sourceUrl: string;
  matchesLocal: boolean;
  confidencePercent: number;
  notes: string;
}

export interface SilentTestRunPayload {
  outcome: "Success" | "Warning" | "Failed";
  message: string;
  exitCode: number | null;
  ranSeconds: number;
  interactionDetected: boolean;
}
