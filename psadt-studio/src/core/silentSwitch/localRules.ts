import type { DetectionConfidence, InstallerFramework, SilentSwitchAlternative } from "./types";

export interface LocalRuleResult {
  installerType: InstallerFramework;
  switches: string;
  confidence: DetectionConfidence;
  notes: string;
  alternatives?: SilentSwitchAlternative[];
}

const FRAMEWORK_RULES: Record<
  InstallerFramework,
  { switches: string; confidence: DetectionConfidence; notes: string }
> = {
  "Inno Setup": {
    switches: "/VERYSILENT /SUPPRESSMSGBOXES /NORESTART",
    confidence: "High",
    notes: "Standard Inno Setup silent parameters.",
  },
  NSIS: {
    switches: "/S",
    confidence: "High",
    notes: "Standard NSIS silent switch.",
  },
  InstallShield: {
    switches: '/s /v"/qn REBOOT=ReallySuppress"',
    confidence: "Medium",
    notes: "InstallShield wrapper — MSI phase often needs /qn.",
  },
  "WiX Burn": {
    switches: "/quiet /norestart",
    confidence: "Medium",
    notes: "WiX Burn bootstrapper quiet mode.",
  },
  Squirrel: {
    switches: "--silent",
    confidence: "Medium",
    notes: "Squirrel updater silent flag.",
  },
  "Advanced Installer": {
    switches: "/qn /norestart",
    confidence: "Medium",
    notes: "Advanced Installer MSI-driven silent install.",
  },
  "MSI wrapper": {
    switches: "/qn /norestart",
    confidence: "Medium",
    notes: "Embedded MSI — prefer MSI silent properties.",
  },
  ClickOnce: {
    switches: "/silent",
    confidence: "Low",
    notes: "ClickOnce — deployment method varies.",
  },
  "Custom bootstrapper": {
    switches: "",
    confidence: "Low",
    notes: "Custom bootstrapper — manual verification required.",
  },
  Unknown: {
    switches: "",
    confidence: "Low",
    notes: "Installer type unknown — do not assume a generic silent switch.",
  },
};

export function localRuleForFramework(
  framework: InstallerFramework,
): LocalRuleResult {
  const rule = FRAMEWORK_RULES[framework] ?? FRAMEWORK_RULES.Unknown;
  return {
    installerType: framework,
    switches: rule.switches,
    confidence: rule.confidence,
    notes: rule.notes,
  };
}

export function mapDetectedType(raw: string): InstallerFramework {
  const lower = raw.toLowerCase();
  if (lower.includes("inno")) return "Inno Setup";
  if (lower.includes("nsis") || lower.includes("nullsoft")) return "NSIS";
  if (lower.includes("installshield")) return "InstallShield";
  if (lower.includes("burn") || lower.includes("wix")) return "WiX Burn";
  if (lower.includes("squirrel")) return "Squirrel";
  if (lower.includes("advanced installer")) return "Advanced Installer";
  if (lower.includes("msi")) return "MSI wrapper";
  if (lower.includes("clickonce")) return "ClickOnce";
  if (lower.includes("bootstrapper")) return "Custom bootstrapper";
  return "Unknown";
}

export function filenameHeuristic(fileName: string): {
  framework: InstallerFramework;
  confidence: DetectionConfidence;
  signal: string;
} | null {
  const lower = fileName.toLowerCase();
  if (lower.includes("innosetup") || lower.endsWith("-setup.exe")) {
    return {
      framework: lower.includes("inno") ? "Inno Setup" : "Inno Setup",
      confidence: "Medium",
      signal: `Filename pattern: ${fileName}`,
    };
  }
  if (lower.includes("nsis")) {
    return { framework: "NSIS", confidence: "Medium", signal: `Filename: ${fileName}` };
  }
  if (lower.includes("burn") || lower.includes("bootstrap")) {
    return { framework: "WiX Burn", confidence: "Medium", signal: `Filename: ${fileName}` };
  }
  if (lower.endsWith(".msi.exe") || lower.includes("msisetup")) {
    return { framework: "MSI wrapper", confidence: "Medium", signal: `Filename: ${fileName}` };
  }
  return null;
}
