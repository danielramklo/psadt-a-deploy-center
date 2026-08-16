export type UninstallRegistryMode = "setUninstalled" | "removeKey";

export interface RegistryTrackingSettings {
  enabled: boolean;
  companyName: string;
  applicationName: string;
  uninstallMode: UninstallRegistryMode;
}

export function createDefaultRegistryTracking(
  companyName = "Ramklo",
  applicationName = "",
): RegistryTrackingSettings {
  return {
    enabled: true,
    companyName,
    applicationName,
    uninstallMode: "setUninstalled",
  };
}

export function registryDetectionKey(
  companyName: string,
  applicationName: string,
): string {
  const company = companyName.trim() || "Ramklo";
  const app = applicationName.trim() || "Application";
  return `HKLM:\\SOFTWARE\\${company}\\InstalledApps\\${app}`;
}

export function clientLogPath(companyName: string, applicationName: string): string {
  const company = companyName.trim() || "Ramklo";
  const app = applicationName.trim() || "Application";
  return `C:\\ProgramData\\${company}\\Logs\\${app}`;
}
