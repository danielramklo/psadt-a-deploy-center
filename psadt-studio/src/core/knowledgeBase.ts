import type { PsadtStudioPackage } from "../types/package";

export interface KnownPackage {
  /** Canonical display name. */
  name: string;
  publisher: string;
  /** Lowercased keywords used to recognise this app from name/publisher/installer. */
  match: string[];
  wingetId?: string;
  installerType: "MSI" | "EXE" | "Advanced Installer" | "Inno Setup" | "NSIS";
  installAction: string;
  installArguments: string;
  uninstallArguments: string;
  repair?: string;
  detection: string;
  intuneDetection: string;
  registryTracking: "Enabled" | "Optional";
  rebootBehaviour: "Suppress" | "Required" | "None";
  requirements: string[];
  prerequisites: string[];
  returnCodes: { code: number; meaning: string }[];
  knownIssues: string[];
  docUrl?: string;
  confidence: number;
}

const STANDARD_RETURN_CODES = [
  { code: 0, meaning: "Success" },
  { code: 3010, meaning: "Success, reboot required (soft reboot)" },
  { code: 1641, meaning: "Success, reboot initiated (hard reboot)" },
];

export const KNOWLEDGE_BASE: KnownPackage[] = [
  {
    name: "Docker Desktop",
    publisher: "Docker Inc.",
    match: ["docker desktop", "docker.dockerdesktop", "docker desktop installer", "dockerdesktop"],
    wingetId: "Docker.DockerDesktop",
    installerType: "EXE",
    installAction: "Start-ADTProcess",
    installArguments: "install --quiet --accept-license",
    uninstallArguments: "uninstall --quiet",
    repair: "Reinstall using the installer (no native repair).",
    detection: "File Version",
    intuneDetection: "Version Match",
    registryTracking: "Enabled",
    rebootBehaviour: "Suppress",
    requirements: ["WSL2", "Hyper-V or virtualization enabled", "Windows 10 22H2 / Windows 11", "x64 only"],
    prerequisites: ["WSL2", "Hyper-V"],
    returnCodes: [...STANDARD_RETURN_CODES],
    knownIssues: [
      "Requires WSL2; install may fail on devices without virtualization.",
      "Service does not auto-start after silent install until reboot or login.",
    ],
    docUrl: "https://docs.docker.com/desktop/setup/install/windows-install/",
    confidence: 95,
  },
  {
    name: "Google Chrome",
    publisher: "Google LLC",
    match: ["google chrome", "chrome", "google.chrome", "googlechromestandaloneenterprise"],
    wingetId: "Google.Chrome",
    installerType: "MSI",
    installAction: "Start-ADTMsiProcess",
    installArguments: "/qn /norestart",
    uninstallArguments: "/qn /norestart",
    detection: "MSI ProductCode",
    intuneDetection: "Registry Version",
    registryTracking: "Enabled",
    rebootBehaviour: "Suppress",
    requirements: ["Windows 10 / 11", "x64"],
    prerequisites: [],
    returnCodes: [...STANDARD_RETURN_CODES],
    knownIssues: ["Auto-updates itself; use Minimum Version detection if you do not block updates."],
    docUrl: "https://chromeenterprise.google/browser/download/",
    confidence: 96,
  },
  {
    name: "Adobe Acrobat Reader",
    publisher: "Adobe Inc.",
    match: ["adobe reader", "acrobat reader", "adobe acrobat", "acroread", "adobe.acrobat.reader"],
    wingetId: "Adobe.Acrobat.Reader.64-bit",
    installerType: "MSI",
    installAction: "Start-ADTMsiProcess",
    installArguments: "/qn /norestart EULA_ACCEPT=YES",
    uninstallArguments: "/qn /norestart",
    detection: "MSI ProductCode",
    intuneDetection: "Version Match",
    registryTracking: "Enabled",
    rebootBehaviour: "Suppress",
    requirements: ["Windows 10 / 11", "x64"],
    prerequisites: [],
    returnCodes: [...STANDARD_RETURN_CODES],
    knownIssues: ["Deploy the customized MSI from Adobe Customization Wizard for enterprise settings."],
    docUrl: "https://www.adobe.com/devnet-docs/acrobatetk/tools/AdminGuide/index.html",
    confidence: 94,
  },
  {
    name: "Zoom Workplace",
    publisher: "Zoom Video Communications, Inc.",
    match: ["zoom", "zoominstaller", "zoom.zoom", "zoomworkplace"],
    wingetId: "Zoom.Zoom",
    installerType: "MSI",
    installAction: "Start-ADTMsiProcess",
    installArguments: "/qn /norestart ZoomAutoUpdate=true",
    uninstallArguments: "/qn /norestart",
    detection: "MSI ProductCode",
    intuneDetection: "Version Match",
    registryTracking: "Enabled",
    rebootBehaviour: "Suppress",
    requirements: ["Windows 10 / 11", "x64"],
    prerequisites: [],
    returnCodes: [...STANDARD_RETURN_CODES],
    knownIssues: ["Use the MSI (ZoomInstallerFull.msi) for SYSTEM-context deployment."],
    docUrl: "https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=KB0060900",
    confidence: 93,
  },
  {
    name: "Cisco Secure Client (AnyConnect)",
    publisher: "Cisco Systems, Inc.",
    match: ["cisco anyconnect", "anyconnect", "cisco secure client", "cisco.secureclient"],
    wingetId: "Cisco.Secure-Client",
    installerType: "MSI",
    installAction: "Start-ADTMsiProcess",
    installArguments: "/qn /norestart",
    uninstallArguments: "/qn /norestart",
    detection: "MSI ProductCode",
    intuneDetection: "Version Match",
    registryTracking: "Enabled",
    rebootBehaviour: "Suppress",
    requirements: ["Windows 10 / 11", "x64"],
    prerequisites: [],
    returnCodes: [...STANDARD_RETURN_CODES],
    knownIssues: ["Module MSIs (VPN, Umbrella, etc.) must be installed in the correct order."],
    confidence: 90,
  },
  {
    name: "Notepad++",
    publisher: "Notepad++ Team",
    match: ["notepad++", "notepad", "notepad++.notepad++", "npp"],
    wingetId: "Notepad++.Notepad++",
    installerType: "NSIS",
    installAction: "Start-ADTProcess",
    installArguments: "/S",
    uninstallArguments: "/S",
    detection: "Registry Version",
    intuneDetection: "Registry Version",
    registryTracking: "Enabled",
    rebootBehaviour: "None",
    requirements: ["Windows 10 / 11"],
    prerequisites: [],
    returnCodes: [...STANDARD_RETURN_CODES],
    knownIssues: ["NSIS installer; uninstaller is unins000.exe or use registry UninstallString."],
    docUrl: "https://npp-user-manual.org/docs/binary-translation/",
    confidence: 92,
  },
  {
    name: "7-Zip",
    publisher: "Igor Pavlov",
    match: ["7-zip", "7zip", "7z", "igor pavlov", "7zip.7zip"],
    wingetId: "7zip.7zip",
    installerType: "MSI",
    installAction: "Start-ADTMsiProcess",
    installArguments: "/qn /norestart",
    uninstallArguments: "/qn /norestart",
    detection: "MSI ProductCode",
    intuneDetection: "Version Match",
    registryTracking: "Enabled",
    rebootBehaviour: "None",
    requirements: ["Windows 10 / 11", "x64"],
    prerequisites: [],
    returnCodes: [...STANDARD_RETURN_CODES],
    knownIssues: ["EXE installer also exists; prefer the MSI (7zXXXX-x64.msi) for Intune."],
    docUrl: "https://www.7-zip.org/download.html",
    confidence: 95,
  },
  {
    name: "Visual Studio Code",
    publisher: "Microsoft Corporation",
    match: ["visual studio code", "vscode", "vs code", "microsoft.visualstudiocode", "vscodesetup"],
    wingetId: "Microsoft.VisualStudioCode",
    installerType: "Inno Setup",
    installAction: "Start-ADTProcess",
    installArguments: "/VERYSILENT /NORESTART /MERGETASKS=!runcode",
    uninstallArguments: "/VERYSILENT /NORESTART",
    detection: "Registry Version",
    intuneDetection: "Registry Version",
    registryTracking: "Enabled",
    rebootBehaviour: "None",
    requirements: ["Windows 10 / 11", "x64"],
    prerequisites: [],
    returnCodes: [...STANDARD_RETURN_CODES],
    knownIssues: [
      "Use the System Installer (VSCodeSetup-x64) for SYSTEM-context deployment, not the User Installer.",
    ],
    docUrl: "https://code.visualstudio.com/docs/setup/windows",
    confidence: 94,
  },
  {
    name: "Sophos Connect",
    publisher: "Sophos Ltd.",
    match: ["sophos connect", "sophosconnect", "sophos"],
    installerType: "MSI",
    installAction: "Start-ADTMsiProcess",
    installArguments: "/qn /norestart",
    uninstallArguments: "/qn /norestart",
    detection: "MSI ProductCode",
    intuneDetection: "Version Match",
    registryTracking: "Enabled",
    rebootBehaviour: "Suppress",
    requirements: ["Windows 10 / 11", "x64"],
    prerequisites: [],
    returnCodes: [...STANDARD_RETURN_CODES],
    knownIssues: ["Distribute the .scx provisioning file alongside the client for auto-config."],
    confidence: 88,
  },
  {
    name: "Dell Command | Update",
    publisher: "Dell Inc.",
    match: ["dell command update", "dell command | update", "dcu", "dell.commandupdate"],
    wingetId: "Dell.CommandUpdate",
    installerType: "EXE",
    installAction: "Start-ADTProcess",
    installArguments: "/s",
    uninstallArguments: "/s /x",
    detection: "Registry Version",
    intuneDetection: "Registry Version",
    registryTracking: "Enabled",
    rebootBehaviour: "Suppress",
    requirements: ["Dell hardware", "Windows 10 / 11", "x64"],
    prerequisites: [],
    returnCodes: [...STANDARD_RETURN_CODES, { code: 2, meaning: "Reboot required (DCU)" }],
    knownIssues: ["Only applicable to Dell hardware; add a hardware requirement rule in Intune."],
    confidence: 88,
  },
  {
    name: "Monitor ERP",
    publisher: "Monitor ERP System AB",
    match: ["monitor erp", "monitor g5", "monitor", "monitor erp system"],
    installerType: "MSI",
    installAction: "Start-ADTMsiProcess",
    installArguments: "/qn /norestart",
    uninstallArguments: "/qn /norestart",
    detection: "Registry Version",
    intuneDetection: "Version Match",
    registryTracking: "Enabled",
    rebootBehaviour: "Suppress",
    requirements: ["Windows 10 / 11", "x64", ".NET runtime"],
    prerequisites: [".NET Desktop Runtime"],
    returnCodes: [...STANDARD_RETURN_CODES],
    knownIssues: ["Client connects to a specific server/instance; verify config after install."],
    confidence: 85,
  },
];

/**
 * Find the best knowledge base entry for a package by matching name/publisher/
 * source installer file name. Returns null if no confident match.
 */
export function matchKnownPackage(pkg: PsadtStudioPackage): KnownPackage | null {
  const haystack = [
    pkg.metadata.applicationName,
    pkg.metadata.publisher,
    pkg.msiMetadata?.productName ?? "",
    pkg.msiMetadata?.manufacturer ?? "",
    ...pkg.sourceFiles.map((f) => f.fileName),
  ]
    .join(" ")
    .toLowerCase();

  let best: { entry: KnownPackage; score: number } | null = null;
  for (const entry of KNOWLEDGE_BASE) {
    let score = 0;
    for (const token of entry.match) {
      if (haystack.includes(token)) {
        score += token.length;
      }
    }
    if (score > 0 && (!best || score > best.score)) {
      best = { entry, score };
    }
  }
  return best?.entry ?? null;
}
