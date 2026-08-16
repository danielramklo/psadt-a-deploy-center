import type {
  DetectionRule,
  ExitCodeRule,
  IntuneDeploymentInstructions,
  SccmDeploymentInstructions,
} from "../../types/packagingAnalysis";

export const INTUNE_INSTALL_COMMAND =
  "powershell.exe -ExecutionPolicy Bypass -File .\\Invoke-AppDeployToolkit.ps1 -DeploymentType Install -DeployMode Silent";
export const INTUNE_UNINSTALL_COMMAND =
  "powershell.exe -ExecutionPolicy Bypass -File .\\Invoke-AppDeployToolkit.ps1 -DeploymentType Uninstall -DeployMode Silent";
export const SCCM_INSTALL_COMMAND =
  "powershell.exe -ExecutionPolicy Bypass -File Invoke-AppDeployToolkit.ps1 -DeploymentType Install -DeployMode Silent";
export const SCCM_UNINSTALL_COMMAND =
  "powershell.exe -ExecutionPolicy Bypass -File Invoke-AppDeployToolkit.ps1 -DeploymentType Uninstall -DeployMode Silent";

export interface InstructionInput {
  installContext: "system" | "user";
  architecture: string;
  detectionRules: DetectionRule[];
  detectionScript?: string;
  exitCodes: ExitCodeRule[];
  hasUncRisk: boolean;
  requiresSystemProfileDesktop?: boolean;
}

export function buildIntuneInstructions(
  input: InstructionInput,
): IntuneDeploymentInstructions {
  const notes: string[] = [];
  if (input.requiresSystemProfileDesktop) {
    notes.push(
      "Vid LocalSystem måste C:\\Windows\\System32\\config\\systemprofile\\Desktop finnas — " +
        "PSADT-scriptet skapar den i Pre-Install.",
    );
  }
  if (input.hasUncRisk) {
    notes.push(
      "Paketera licens/config lokalt i .intunewin istället för att läsa från UNC under SYSTEM.",
    );
  }
  if (input.detectionRules.some((r) => r.mustVerifyAfterTest)) {
    notes.push(
      "Detection måste verifieras efter testinstallation — custom script rekommenderas tills huvud-EXE är känd.",
    );
  }
  notes.push("Skapa .intunewin med IntuneWinAppUtil mot deployment-mappen.");

  return {
    appType: "Windows app (Win32)",
    installBehavior: input.installContext,
    restartBehavior: "No specific action",
    installCommand: INTUNE_INSTALL_COMMAND,
    uninstallCommand: INTUNE_UNINSTALL_COMMAND,
    operatingSystem: "Windows 10 22H2 or newer / Windows 11",
    architecture: input.architecture,
    detectionRules: input.detectionRules,
    detectionScript: input.detectionScript,
    returnCodes: input.exitCodes,
    notes,
  };
}

export function buildSccmInstructions(
  input: InstructionInput,
): SccmDeploymentInstructions {
  const detectionMethods: string[] = [];
  if (input.detectionRules.some((r) => r.type === "folder" || r.type === "file")) {
    detectionMethods.push("File system (mapp/fil finns)");
  }
  if (input.detectionRules.some((r) => r.type === "registry")) {
    detectionMethods.push("Registry");
  }
  detectionMethods.push("Custom PowerShell script");

  const notes: string[] = [
    "Distribuera till Device Collection vid Install for system.",
    "Required för obligatorisk utrullning, Available för Software Center-installation.",
  ];
  if (input.requiresSystemProfileDesktop) {
    notes.push(
      "Install for system kräver systemprofile\\Desktop — hanteras i PSADT Pre-Install.",
    );
  }

  return {
    deploymentType: "Script Installer",
    installationBehavior:
      input.installContext === "system" ? "Install for system" : "Install for user",
    logonRequirement: "Whether or not a user is logged on",
    programVisibility: "Hidden",
    maxRunTimeMinutes: 60,
    installCommand: SCCM_INSTALL_COMMAND,
    uninstallCommand: SCCM_UNINSTALL_COMMAND,
    detectionMethods,
    detectionScript: input.detectionScript,
    recommendedCollection: "Device Collection",
    recommendedPurpose: "Available or Required",
    notes,
  };
}
