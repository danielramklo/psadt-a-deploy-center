export interface CodeExplanation {
  code: string;
  category: string;
  title: string;
  meaning: string;
  recommendation: string;
}

interface CodeEntry {
  category: string;
  title: string;
  meaning: string;
  recommendation: string;
}

/** MSI / Windows Installer exit codes. */
const MSI_CODES: Record<string, CodeEntry> = {
  "0": { category: "MSI", title: "Success", meaning: "The action completed successfully.", recommendation: "No action needed." },
  "1602": { category: "MSI", title: "User cancelled", meaning: "The user cancelled the installation.", recommendation: "Run in silent mode (-DeployMode Silent) for unattended deployment." },
  "1603": { category: "MSI", title: "Fatal error during installation", meaning: "A generic fatal error. Often caused by missing prerequisites, permissions, or an existing install.", recommendation: "Check the MSI/PSADT log, run as SYSTEM on a test VM, and verify the silent switch and prerequisites." },
  "1605": { category: "MSI", title: "Product not installed", meaning: "This action is only valid for installed products.", recommendation: "The uninstall ProductCode does not match an installed product. Verify the ProductCode." },
  "1618": { category: "MSI", title: "Another installation in progress", meaning: "Windows Installer is busy (msiexec mutex).", recommendation: "Retry after the other installation finishes. Intune treats 1618 as a retry code." },
  "1619": { category: "MSI", title: "Installation package could not be opened", meaning: "The MSI path is invalid or the file is missing.", recommendation: "Verify the MSI is in the Files folder and the path is correct." },
  "1620": { category: "MSI", title: "Installation package could not be opened", meaning: "The MSI is invalid or corrupted.", recommendation: "Re-download the installer and rebuild the package." },
  "1633": { category: "MSI", title: "Platform not supported", meaning: "The package is not supported on this platform.", recommendation: "Check the architecture requirement (x86/x64)." },
  "1638": { category: "MSI", title: "Another version is already installed", meaning: "A product with this UpgradeCode is already installed.", recommendation: "Use the correct UpgradeCode handling or uninstall the previous version first." },
  "1641": { category: "MSI", title: "Success, reboot initiated", meaning: "The install succeeded and a restart was initiated.", recommendation: "Map 1641 as a hard reboot return code in Intune/SCCM." },
  "3010": { category: "MSI", title: "Success, reboot required", meaning: "The install succeeded but a restart is required to complete.", recommendation: "Map 3010 as a soft reboot return code in Intune/SCCM." },
};

/** PSAppDeployToolkit exit codes. */
const PSADT_CODES: Record<string, CodeEntry> = {
  "60001": { category: "PSADT", title: "Unhandled error in deployment script", meaning: "PSADT caught an unhandled exception in Invoke-AppDeployToolkit.ps1.", recommendation: "Open the PSADT log; check the failing command and parameters." },
  "60002": { category: "PSADT", title: "Error executing Start-ADTProcess/Start-ADTMsiProcess", meaning: "A process launch failed.", recommendation: "Verify the installer path and arguments. Test the command manually." },
  "60008": { category: "PSADT", title: "Deployment script exited with error", meaning: "The toolkit terminated due to a script error.", recommendation: "Review the PSADT log file for the line that failed." },
  "69000": { category: "PSADT", title: "Fast-retry / app defer", meaning: "PSADT requested a retry (e.g. app running).", recommendation: "Ensure -DeployMode Silent is used so no deferral prompts occur." },
};

/** Common Intune Win32 HRESULT / agent codes. */
const HRESULT_CODES: Record<string, CodeEntry> = {
  "0x80070005": { category: "Intune HRESULT", title: "Access denied", meaning: "The agent lacked permission to perform the action.", recommendation: "Run install logic in SYSTEM context; avoid per-user paths in System installs." },
  "0x87D1041C": { category: "Intune HRESULT", title: "Application not detected after install", meaning: "Install reported success but detection rule did not match.", recommendation: "Fix the detection rule — ensure Registry InstallStatus = Installed AND Version matches the deployed version." },
  "0x87D300C9": { category: "Intune HRESULT", title: "App enforcement failed", meaning: "The Win32 app failed during enforcement.", recommendation: "Check AppWorkload.log and the PSADT log for the actual exit code." },
  "0x80070002": { category: "Intune HRESULT", title: "File not found", meaning: "A required file or path was not found.", recommendation: "Verify source files are inside the .intunewin and paths are relative to the package root." },
  "0x80073CF9": { category: "Intune HRESULT", title: "Install failed (MSIX/Appx)", meaning: "MSIX/Appx provisioning failed.", recommendation: "Validate the MSIX signature and dependencies." },
};

export const LOG_PATHS = {
  intune: [
    "C:\\ProgramData\\Microsoft\\IntuneManagementExtension\\Logs\\AppWorkload.log",
    "C:\\ProgramData\\Microsoft\\IntuneManagementExtension\\Logs\\AppActionProcessor.log",
    "C:\\ProgramData\\Microsoft\\IntuneManagementExtension\\Logs\\AgentExecutor.log",
    "C:\\ProgramData\\Microsoft\\IntuneManagementExtension\\Logs\\IntuneManagementExtension.log",
  ],
  sccm: ["AppEnforce.log", "AppDiscovery.log"],
};

export function decodeErrorCode(raw: string): CodeExplanation | null {
  const input = raw.trim();
  if (!input) return null;

  const isHex = /^0x[0-9a-fA-F]+$/.test(input);
  const normalizedHex = isHex ? `0x${input.slice(2).toUpperCase()}` : "";

  // HRESULT lookup (hex)
  if (isHex) {
    const hit = HRESULT_CODES[normalizedHex];
    if (hit) return { code: normalizedHex, ...hit };
    // Negative win32 → hex conversions are uncommon; report generic
    return {
      code: normalizedHex,
      category: "HRESULT",
      title: "Unrecognized HRESULT",
      meaning: "This HRESULT is not in the built-in catalog.",
      recommendation:
        "Search the code in AppWorkload.log context. Low 16 bits often map to a Win32/MSI code.",
    };
  }

  // Numeric: MSI then PSADT
  if (MSI_CODES[input]) return { code: input, ...MSI_CODES[input] };
  if (PSADT_CODES[input]) return { code: input, ...PSADT_CODES[input] };

  return {
    code: input,
    category: "Unknown",
    title: "Unrecognized code",
    meaning: "No matching MSI, PSADT, or Intune code was found.",
    recommendation:
      "Check the install/PSADT log around the failure. For MSI, look for 'return value 3' lines.",
  };
}
