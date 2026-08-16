import type { DetectionRule } from "../types/detection";
import { registryDetectionKey } from "../types/registryTracking";

export function createRegistryDetectionRules(
  companyName: string,
  applicationName: string,
  version: string,
  includeVersionRule: boolean,
): DetectionRule[] {
  const key = registryDetectionKey(companyName, applicationName);
  const rules: DetectionRule[] = [
    {
      id: crypto.randomUUID(),
      type: "registryValueEquals",
      label: `InstallStatus = Installed (${key})`,
      enabled: true,
      key,
      name: "InstallStatus",
      expectedValue: "Installed",
    },
  ];

  if (includeVersionRule && version.trim()) {
    rules.push({
      id: crypto.randomUUID(),
      type: "registryValueEquals",
      label: `Version >= ${version}`,
      enabled: true,
      key,
      name: "Version",
      expectedValue: version.trim(),
    });
  }

  return rules;
}

export function ensureDefaultRegistryDetection(
  rules: DetectionRule[],
  companyName: string,
  applicationName: string,
  version: string,
): DetectionRule[] {
  const hasRegistry = rules.some(
    (r) =>
      r.enabled &&
      r.type === "registryValueEquals" &&
      r.name === "InstallStatus",
  );
  if (hasRegistry) return rules;
  return [
    ...createRegistryDetectionRules(
      companyName,
      applicationName,
      version,
      true,
    ),
    ...rules,
  ];
}
