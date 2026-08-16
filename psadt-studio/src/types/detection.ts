export type DetectionRuleType =
  | "msiProductCode"
  | "fileExists"
  | "fileVersion"
  | "registryKeyExists"
  | "registryValueEquals"
  | "customScript";

export interface BaseDetectionRule {
  id: string;
  type: DetectionRuleType;
  label: string;
  enabled: boolean;
}

export interface MsiProductCodeRule extends BaseDetectionRule {
  type: "msiProductCode";
  productCode: string;
}

export interface FileExistsRule extends BaseDetectionRule {
  type: "fileExists";
  path: string;
}

export interface FileVersionRule extends BaseDetectionRule {
  type: "fileVersion";
  path: string;
  operator: "greaterThanOrEqual" | "equal";
  version: string;
}

export interface RegistryKeyExistsRule extends BaseDetectionRule {
  type: "registryKeyExists";
  key: string;
}

export interface RegistryValueEqualsRule extends BaseDetectionRule {
  type: "registryValueEquals";
  key: string;
  name: string;
  expectedValue: string;
}

export interface CustomDetectionScriptRule extends BaseDetectionRule {
  type: "customScript";
  script: string;
}

export type DetectionRule =
  | MsiProductCodeRule
  | FileExistsRule
  | FileVersionRule
  | RegistryKeyExistsRule
  | RegistryValueEqualsRule
  | CustomDetectionScriptRule;
