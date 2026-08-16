// Centralized Help content. Articles are addressable by id so contextual
// "Learn more" links elsewhere in the app can deep-link to the right article.

export type HelpBlock =
  | { kind: "p"; text: string }
  | { kind: "h"; text: string }
  | { kind: "ul"; items: string[] }
  | { kind: "ol"; items: string[] }
  | { kind: "code"; text: string }
  | { kind: "callout"; tone: "info" | "good" | "warn"; text: string };

export interface HelpArticle {
  id: string;
  title: string;
  category: string;
  summary: string;
  body: HelpBlock[];
}

export const HELP_ARTICLES: HelpArticle[] = [
  {
    id: "getting-started",
    title: "Getting Started",
    category: "Basics",
    summary: "Set up the app and ship your first package end to end.",
    body: [
      { kind: "h", text: "1. Configure Settings" },
      { kind: "p", text: "Open Settings and fill in the machine-wide defaults used for every package:" },
      {
        kind: "ul",
        items: [
          "Company Name — used in registry tracking and documentation.",
          "Repository Root — where your deployment packages live on disk.",
          "Output Folder — where built packages and IntuneWin files are written.",
          "PSADT Template — the PSAppDeployToolkit v4 template (auto-installable from Settings → Advanced).",
          "IntuneWinAppUtil — the Microsoft Win32 Content Prep Tool used to build .intunewin files.",
        ],
      },
      { kind: "h", text: "2. Create a new package" },
      {
        kind: "ol",
        items: [
          "Go to New Package and select MSI or EXE.",
          "Run Analyze Installer to auto-detect metadata, silent switches and detection.",
          "Review the recommendations.",
          "Configure install/uninstall arguments.",
          "Configure detection (Registry Tracking + Exact Version is recommended).",
          "Build the package.",
        ],
      },
      { kind: "h", text: "3. Build IntuneWin" },
      {
        kind: "ol",
        items: [
          "Click Build IntuneWin.",
          "Open the Intune folder.",
          "Use the generated Intune instructions and commands.",
        ],
      },
      { kind: "h", text: "4. Deploy in Intune" },
      {
        kind: "ol",
        items: [
          "Upload the .intunewin file as a Win32 app.",
          "Use the generated install command.",
          "Use the generated uninstall command.",
          "Use the generated detection script or registry detection rule.",
        ],
      },
      { kind: "h", text: "5. Test" },
      {
        kind: "ol",
        items: [
          "Deploy to a test group.",
          "Review the Intune logs (see Troubleshooting).",
          "Review the PSADT logs at your configured log path.",
        ],
      },
    ],
  },
  {
    id: "detection-explained",
    title: "Detection explained",
    category: "Detection",
    summary: "Why version-aware detection matters and which method to choose.",
    body: [
      { kind: "p", text: "Detection tells Intune/SCCM whether an app is already installed. Weak detection causes updates to be skipped or apps to reinstall in a loop." },
      { kind: "h", text: "Bad detection" },
      { kind: "p", text: "InstallStatus only — checks that the app is installed but not which version." },
      {
        kind: "callout",
        tone: "warn",
        text: "If the version is not checked, Intune may think an older version is already installed and skip the update.",
      },
      { kind: "h", text: "Better detection" },
      { kind: "p", text: "InstallStatus + Version — confirms the app is installed AND the deployed version matches." },
      { kind: "h", text: "Recommended default" },
      { kind: "p", text: "Registry Tracking + Exact Version." },
      {
        kind: "code",
        text: "HKLM:\\SOFTWARE\\<CompanyName>\\InstalledApps\\<ApplicationName>\nInstallStatus = Installed\nVersion = 8.9.6",
      },
      { kind: "h", text: "Detection options" },
      {
        kind: "ul",
        items: [
          "Registry Tracking + Exact Version — match a single exact version (best for most apps).",
          "Registry Tracking + Minimum Version — match version >= the deployed version (good for auto-updating apps).",
          "MSI ProductCode — detect by the MSI ProductCode (only valid per exact MSI build).",
          "File Version — check a file's version on disk.",
          "Custom PowerShell — full control via a detection script.",
        ],
      },
      {
        kind: "callout",
        tone: "good",
        text: "Use the Smart Fix \"Enable Registry Tracking + Exact Version\" on the package Health screen to fix non-version-aware detection in one click.",
      },
    ],
  },
  {
    id: "registry-tracking",
    title: "Registry Tracking explained",
    category: "Detection",
    summary: "How the app writes an install marker you can detect reliably.",
    body: [
      { kind: "p", text: "Registry Tracking writes a small marker to HKLM during install and removes it during uninstall. Detection then reads that marker." },
      {
        kind: "code",
        text: "HKLM:\\SOFTWARE\\<CompanyName>\\InstalledApps\\<ApplicationName>\nInstallStatus = Installed\nVersion = <deployed version>\nInstallDate = <yyyy-MM-dd>",
      },
      { kind: "p", text: "Because the app fully controls this key, detection is consistent across MSI, EXE and advanced packages — unlike ProductCode detection which only works for a specific MSI build." },
      {
        kind: "callout",
        tone: "info",
        text: "Pair Registry Tracking with Exact Version so updates correctly replace older versions.",
      },
    ],
  },
  {
    id: "version-aware-detection",
    title: "Version-aware detection",
    category: "Detection",
    summary: "Make sure updates actually replace older versions.",
    body: [
      { kind: "p", text: "Version-aware detection includes the deployed version in the detection rule. Without it, the agent only checks presence, not version." },
      { kind: "h", text: "Exact vs Minimum" },
      {
        kind: "ul",
        items: [
          "Exact Version: Version = 8.9.6 — detected only when exactly that version is present. Best when you control each release.",
          "Minimum Version: Version >= 8.9.6 — detected for that version or newer. Best for apps that self-update.",
        ],
      },
      {
        kind: "callout",
        tone: "warn",
        text: "ProductCode-only detection is not version-aware for EXE installers and breaks on every MSI rebuild that changes the ProductCode.",
      },
    ],
  },
  {
    id: "arguments",
    title: "Arguments and variables",
    category: "Packaging",
    summary: "Configure silent install/uninstall switches and reusable variables.",
    body: [
      { kind: "p", text: "Arguments are the command-line switches passed to your installer. Silent switches make installs unattended." },
      { kind: "h", text: "Common MSI switches" },
      { kind: "code", text: "msiexec /i \"App.msi\" /qn /norestart" },
      { kind: "h", text: "Common EXE switches" },
      {
        kind: "ul",
        items: [
          "/S or /silent (NSIS / many installers)",
          "/quiet /norestart (many vendor installers)",
          "--silent (Chromium-based installers)",
        ],
      },
      {
        kind: "callout",
        tone: "info",
        text: "Run Analyze Installer first — it researches the likely silent switch and marks it Verified / Likely / Unverified.",
      },
      { kind: "h", text: "Variables" },
      { kind: "p", text: "Variables let you reuse values (paths, license keys, server names) across actions without hardcoding them in multiple places." },
    ],
  },
  {
    id: "intunewin",
    title: "IntuneWin build",
    category: "Deployment",
    summary: "Package your build into a .intunewin Win32 app.",
    body: [
      { kind: "p", text: "The .intunewin file is the Win32 app format Intune expects. The app wraps your built PSADT package using the Microsoft Win32 Content Prep Tool (IntuneWinAppUtil.exe)." },
      { kind: "ol", items: [
        "Build the package first.",
        "Click Build IntuneWin.",
        "The app verifies the .intunewin exists, is non-empty, and includes the setup file, Intune-Install-Info.txt, README.md and Detection.ps1.",
        "Open the Intune folder to find the .intunewin and generated instructions.",
      ] },
      { kind: "h", text: "Install / uninstall commands" },
      { kind: "code", text: "Install:   Invoke-AppDeployToolkit.exe -DeploymentType Install -DeployMode Silent\nUninstall: Invoke-AppDeployToolkit.exe -DeploymentType Uninstall -DeployMode Silent" },
      {
        kind: "callout",
        tone: "info",
        text: "Set IntuneWinAppUtil.exe in Settings → Intune. You can download it from Settings → Advanced if missing.",
      },
    ],
  },
  {
    id: "upload-to-intune",
    title: "How to upload to Intune",
    category: "Deployment",
    summary: "Create a Win32 app in Intune from your .intunewin.",
    body: [
      { kind: "ol", items: [
        "In the Intune admin center, go to Apps → Windows → Add → Windows app (Win32).",
        "Upload the generated .intunewin file.",
        "Set the install command (see IntuneWin build).",
        "Set the uninstall command.",
        "Set Install behavior to System.",
        "Add the detection rule — use the generated Detection.ps1 or a registry rule (InstallStatus = Installed and Version).",
        "Map return codes: 3010 = soft reboot, 1641 = hard reboot, 1618 = retry.",
        "Assign to a test group and Save.",
      ] },
      {
        kind: "callout",
        tone: "info",
        text: "The generated Intune-Install-Info.txt contains copy-paste ready commands and detection details for this exact package.",
      },
    ],
  },
  {
    id: "sccm",
    title: "How to create an SCCM application",
    category: "Deployment",
    summary: "Deploy the same package via Configuration Manager.",
    body: [
      { kind: "ol", items: [
        "In the Configuration Manager console, create a new Application (manually specify info).",
        "Add a Script Installer deployment type pointing at the package content.",
        "Install program: Invoke-AppDeployToolkit.exe -DeploymentType Install -DeployMode Silent",
        "Uninstall program: Invoke-AppDeployToolkit.exe -DeploymentType Uninstall -DeployMode Silent",
        "Detection method: use SCCM-Detection.ps1 (registry + version) generated in SupportFiles.",
        "Set 'Install for system', and map 3010/1641 reboot codes.",
        "Distribute content and deploy to a test collection.",
      ] },
      {
        kind: "ul",
        items: [
          "SCCM logs: AppEnforce.log (install) and AppDiscovery.log (detection).",
        ],
      },
    ],
  },
  {
    id: "repository-vs-library",
    title: "Repository vs Package Library",
    category: "Basics",
    summary: "Understand the difference between disk scanning and managed packages.",
    body: [
      { kind: "h", text: "Package Library" },
      { kind: "p", text: "Packages managed by PSADT - A Deploy Center. Use it to open, edit, build, create new versions, view health and delete packages." },
      { kind: "h", text: "Repository" },
      { kind: "p", text: "A file system location where deployment packages are stored. Use it to select a repository root, scan disk for existing PSADT packages, import them into the library and repair metadata." },
      {
        kind: "callout",
        tone: "info",
        text: "The Repository scanner only lists valid PSADT package roots (one row per package), not the folders inside them.",
      },
    ],
  },
  {
    id: "import-existing",
    title: "Import an existing PSADT package",
    category: "Basics",
    summary: "Bring old or manually-built PSADT v4 packages under management.",
    body: [
      { kind: "p", text: "Use Repository → Import Existing PSADT Package to select a folder. The app validates it is a PSADT v4 package:" },
      { kind: "ul", items: [
        "Invoke-AppDeployToolkit.ps1 / .exe exists",
        "PSAppDeployToolkit folder exists",
        "Config folder exists",
        "Files folder exists",
      ] },
      { kind: "p", text: "It then analyzes metadata, installer files, install/uninstall actions, detection, registry tracking, Intune folder and README, creates a deploycenter.json and adds the package to your library." },
    ],
  },
  {
    id: "new-version",
    title: "Creating a new version",
    category: "Lifecycle",
    summary: "Update a package and auto-generate release notes.",
    body: [
      { kind: "p", text: "When a newer installer is imported for an app that already exists (same Application Name + Publisher), the app prompts to create a new version." },
      { kind: "ol", items: [
        "Import the new installer.",
        "Confirm the version update.",
        "Review the comparison (old vs new): version, installer, ProductCode, arguments, detection, IntuneWin status.",
        "Build the package and rebuild IntuneWin.",
      ] },
      {
        kind: "callout",
        tone: "good",
        text: "The app auto-generates Package Release Notes and writes a CHANGELOG-PACKAGE.md inside the package folder for every new version.",
      },
    ],
  },
  {
    id: "health-score",
    title: "Intune Ready Score & Smart Fixes",
    category: "Lifecycle",
    summary: "Understand the package health score and fix issues in one click.",
    body: [
      { kind: "p", text: "The Intune Ready Score (0–100) summarizes how deployment-ready a package is. It checks:" },
      { kind: "ul", items: [
        "Detection is version-aware",
        "Uninstall action exists",
        "IntuneWin built",
        "README generated",
        "Detection.ps1 generated",
        "Company Portal icon exists",
        "Silent switch verified",
        "Registry tracking enabled",
        "Pre-flight checks passed",
      ] },
      { kind: "p", text: "The score maps to a status: Ready, Review Needed, or High Risk. Click the score to see each check and a Smart Fix button for issues the app can resolve automatically." },
    ],
  },
  {
    id: "troubleshooting",
    title: "Troubleshooting",
    category: "Support",
    summary: "Logs, common issues and an error-code lookup.",
    body: [
      { kind: "h", text: "Intune logs" },
      { kind: "code", text: "C:\\ProgramData\\Microsoft\\IntuneManagementExtension\\Logs\\AppWorkload.log\nC:\\ProgramData\\Microsoft\\IntuneManagementExtension\\Logs\\AppActionProcessor.log\nC:\\ProgramData\\Microsoft\\IntuneManagementExtension\\Logs\\AgentExecutor.log\nC:\\ProgramData\\Microsoft\\IntuneManagementExtension\\Logs\\IntuneManagementExtension.log" },
      { kind: "h", text: "SCCM logs" },
      { kind: "code", text: "AppEnforce.log\nAppDiscovery.log" },
      { kind: "h", text: "PSADT logs" },
      { kind: "p", text: "Your configured package log path (Settings → General → Log Root)." },
      { kind: "h", text: "Common issues" },
      { kind: "ul", items: [
        "Detection fails — make detection version-aware.",
        "Install timeout — verify the silent switch is correct.",
        "App installs as user instead of system — set Install behavior to System.",
        "Missing source file — ensure files are inside the .intunewin.",
        "MSI 1603 — fatal error; check prerequisites and logs.",
        "MSI 1618 — another install in progress; retry.",
        "Exit code 3010 — success, reboot required; map as soft reboot.",
        "Access denied — run in SYSTEM context.",
      ] },
      {
        kind: "callout",
        tone: "info",
        text: "Use the error-code lookup below (or the Troubleshooting tab in a package) to decode codes like 1603, 1618, 3010 or 0x80070005.",
      },
    ],
  },
  {
    id: "logs",
    title: "Logs",
    category: "Support",
    summary: "Where build and deployment logs live.",
    body: [
      { kind: "p", text: "The Logs section records app actions and build output. Deployment logs are written by PSADT at your configured log root and by Intune/SCCM at the paths listed in Troubleshooting." },
    ],
  },
  {
    id: "faq",
    title: "FAQ",
    category: "Support",
    summary: "Frequently asked questions.",
    body: [
      { kind: "h", text: "Where is my configuration stored?" },
      { kind: "code", text: "%ProgramData%\\PSADT-A-Deploy-Center\\config.json" },
      { kind: "h", text: "How do I move to another workstation?" },
      { kind: "p", text: "Use Settings → Backup & Restore to export your configuration and package library, then import the backup on the new machine." },
      { kind: "h", text: "Which PSADT version is used?" },
      { kind: "p", text: "PSAppDeployToolkit v4 (default template 4.1.8). You can update the template from Settings → Advanced." },
      { kind: "h", text: "Does the app check for updates online?" },
      { kind: "p", text: "Not yet. Settings → About → Check for updates clearly states when online checking is not configured. The app never shows fake updates." },
    ],
  },
];

export function getHelpArticle(id: string): HelpArticle | undefined {
  return HELP_ARTICLES.find((a) => a.id === id);
}

/** Ordered list of help categories for grouping in the Help nav. */
export const HELP_CATEGORIES = [
  "Basics",
  "Packaging",
  "Detection",
  "Deployment",
  "Lifecycle",
  "Support",
] as const;
