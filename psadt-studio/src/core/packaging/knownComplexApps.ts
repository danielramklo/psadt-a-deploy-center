import type {
  DetectionRule,
  InstallerType,
  PackagingWarning,
  SourceReference,
} from "../../types/packagingAnalysis";

/**
 * A profile for an application that needs more than a plain silent install:
 * extra files, license/certificate, parameters, special context, etc.
 *
 * Monitor ERP is the first golden profile and the template for future
 * complex packages.
 */
export interface ComplexAppProfile {
  id: string;
  displayName: string;
  vendor: string;
  installerType: InstallerType;
  /** Lowercased substrings matched against file name / product name / vendor. */
  matchTokens: string[];

  documentationUrl?: string;
  /** Vendor-confirmed silent switch (do not guess for these). */
  silentSwitch: string;
  silentSwitchSource: string;
  silentSwitchSourceUrl?: string;
  uninstallCommand?: string;

  /** Parameters the installer expects (name + meaning). */
  parameters?: { name: string; meaning: string }[];

  requiresLicenseFile: boolean;
  /** True when the official docs install per-user (LOCALAPPDATA) by default. */
  defaultsToPerUser: boolean;
  /** When deploying as SYSTEM via endpoint management. */
  requiresSystemProfileDesktop: boolean;
  recommendedContext: "system" | "user";
  recommendedScope: "machine" | "user";

  /** Default install folder we recommend for robust per-machine endpoint deploy. */
  recommendedInstallFolder?: string;

  detectionRules: (ctx: ProfileContext) => DetectionRule[];
  warnings: (ctx: ProfileContext) => PackagingWarning[];
  sourceReferences: SourceReference[];
  /** Extra free-text notes surfaced in the report. */
  notes: string[];
}

export interface ProfileContext {
  appName: string;
  companyName: string;
  serverAddress?: string;
  installFolder: string;
  stagingPath: string;
  licenseFileName?: string;
}

const monitorErp: ComplexAppProfile = {
  id: "monitor-erp",
  displayName: "Monitor ERP Windows Client",
  vendor: "Monitor ERP System AB",
  installerType: "exe",
  matchTokens: ["monitor client", "monitor erp", "monitor client setup", "monitorerp"],

  documentationUrl: "https://www.monitorerp.com",
  silentSwitch: "-q",
  silentSwitchSource: "Monitor ERP officiell dokumentation",
  silentSwitchSourceUrl: "https://www.monitorerp.com",
  uninstallCommand: '"Monitor Client Setup.exe" /uninstall /quiet',

  parameters: [
    { name: "INSTALLATION_FOLDER", meaning: "Målmapp för klienten" },
    { name: "LICENSE_PATH", meaning: "Sökväg till MONITOR-certifikatet (.rsa)" },
    { name: "SERVER_ADDRESS", meaning: "Adress till MONITOR-servern" },
  ],

  requiresLicenseFile: true,
  defaultsToPerUser: true,
  requiresSystemProfileDesktop: true,
  recommendedContext: "system",
  recommendedScope: "machine",
  recommendedInstallFolder: "$env:ProgramFiles\\Monitor ERP Client",

  detectionRules: (ctx): DetectionRule[] => [
    {
      id: "monitor-folder",
      type: "folder",
      summary: "Installationsmapp finns",
      value: ctx.installFolder.replace("$env:ProgramFiles", "C:\\Program Files"),
      mustVerifyAfterTest: false,
      recommended: true,
    },
    {
      id: "monitor-script",
      type: "script",
      summary: "Custom detection-script (rekommenderas tills huvud-EXE är känd)",
      value: "Detect-MonitorClient.ps1",
      detail:
        "Använd folder-detection eller verifiera exakt huvud-EXE efter testinstallation.",
      mustVerifyAfterTest: true,
      recommended: true,
    },
  ],

  warnings: (ctx): PackagingWarning[] => {
    const warnings: PackagingWarning[] = [
      {
        id: "monitor-quoting",
        severity: "critical",
        title: "Fel quoting kan skapa endast en Logs-mapp",
        detail:
          "Om INSTALLATION_FOLDER/LICENSE_PATH/SERVER_ADDRESS inte citeras korrekt kan " +
          "installationen 'lyckas' men bara skapa en Logs-mapp i målmappen utan att " +
          "klienten faktiskt installeras.",
        recommendation:
          "Använd alltid escaped quoting i argumentlistan, t.ex. " +
          'INSTALLATION_FOLDER=`"$InstallationFolder`" i PSADT-scriptet.',
      },
      {
        id: "monitor-systemprofile",
        severity: "warning",
        title: "SYSTEM-installation kräver systemprofile\\Desktop",
        detail:
          "Vid Intune/SCCM-installation som LocalSystem måste mappen " +
          "C:\\Windows\\System32\\config\\systemprofile\\Desktop finnas, annars kan " +
          "installationen avbrytas.",
        recommendation:
          "PSADT-scriptet skapar mappen i Pre-Install om den saknas.",
      },
      {
        id: "monitor-peruser",
        severity: "warning",
        title: "Dokumentationens exempel installerar per-user",
        detail:
          "Monitor ERP:s exempel installerar till $env:localappdata\\MonitorERPClient. " +
          "Det fungerar inte bra som SYSTEM eftersom SYSTEM saknar den inloggade " +
          "användarens profil.",
        recommendation:
          `Installera per-machine till ${ctx.installFolder} vid endpoint deployment.`,
      },
      {
        id: "monitor-update",
        severity: "info",
        title: "Uppdatering kräver av- och ominstallation",
        detail:
          "När MONITOR Server uppdateras måste klienten avinstalleras och installeras " +
          "om via endpoint management — alternativt får användaren read/write till " +
          "installationsplatsen så klienten kan uppdatera sig själv.",
      },
    ];

    if (ctx.serverAddress && isUncPath(ctx.licenseFileName ?? "")) {
      warnings.push({
        id: "monitor-unc-license",
        severity: "warning",
        title: "UNC-licensfil kan fallera under SYSTEM",
        detail:
          "SYSTEM-kontot på klienten har normalt inte användarens nätverksbehörighet " +
          "till UNC-sökvägar.",
        recommendation: `Kopiera licensfilen lokalt till ${ctx.stagingPath} före installation.`,
      });
    }

    return warnings;
  },

  sourceReferences: [
    {
      id: "monitor-docs",
      label: "Monitor ERP officiell dokumentation",
      detail:
        "Installationsparametrar (INSTALLATION_FOLDER, LICENSE_PATH, SERVER_ADDRESS), " +
        "avinstallation och krav på systemprofile\\Desktop.",
      url: "https://www.monitorerp.com",
      confidence: "vendor-confirmed",
    },
  ],

  notes: [
    "Installationsfilen finns normalt på MONITOR-servern, t.ex. " +
      "C:\\Program Files\\Monitor ERP System AB\\MONITOR Server\\MONITOR Client Setup.exe.",
    "Avinstallation: \"Monitor Client Setup.exe\" /uninstall /quiet.",
    "Vid endpoint deployment rekommenderas lokal staging i ProgramData för " +
      "förutsägbarhet och enklare detection.",
  ],
};

const PROFILES: ComplexAppProfile[] = [monitorErp];

export function isUncPath(value: string): boolean {
  const v = value.trim();
  return v.startsWith("\\\\") || v.startsWith("//");
}

export function matchComplexAppProfile(opts: {
  appName?: string;
  vendor?: string;
  installerFileName?: string;
}): ComplexAppProfile | null {
  const haystack = [opts.appName, opts.vendor, opts.installerFileName]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  if (!haystack.trim()) return null;
  for (const profile of PROFILES) {
    if (profile.matchTokens.some((token) => haystack.includes(token))) {
      return profile;
    }
  }
  return null;
}

export function getProfileById(id: string): ComplexAppProfile | null {
  return PROFILES.find((p) => p.id === id) ?? null;
}

export function listComplexAppProfiles(): ComplexAppProfile[] {
  return [...PROFILES];
}
