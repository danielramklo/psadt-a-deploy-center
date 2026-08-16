export type LogSeverity = "error" | "warning" | "info";

export interface LogFinding {
  category: string;
  severity: LogSeverity;
  message: string;
  recommendation: string;
  evidence: string;
}

interface LogPattern {
  category: string;
  severity: LogSeverity;
  /** Matched against each line (case-insensitive). */
  pattern: RegExp;
  message: string;
  recommendation: string;
}

const PATTERNS: LogPattern[] = [
  {
    category: "Detection",
    severity: "error",
    pattern: /detection (rule|script) (failed|did not|was not satisfied)|not detected|0x87D1041C/i,
    message: "Detection failed — Intune reports the app as not installed after install.",
    recommendation:
      "Verify the detection rule matches what is actually written. For Registry Tracking, ensure InstallStatus=Installed and Version equals the deployed version.",
  },
  {
    category: "Exit code",
    severity: "warning",
    pattern: /exit code[:= ]+(3010|1641)\b/i,
    message: "Installer returned a reboot exit code (3010 / 1641).",
    recommendation:
      "Add 3010 and 1641 as success/soft-reboot return codes in Intune so the install is not reported as failed.",
  },
  {
    category: "Exit code",
    severity: "error",
    pattern: /exit code[:= ]+(1603|1618|1619|1633)\b/i,
    message: "MSI returned a fatal error exit code.",
    recommendation:
      "1603 = fatal error (often permissions or a pending reboot); 1618 = another install in progress; 1619 = MSI package could not be opened. Check the MSI log and run in SYSTEM context.",
  },
  {
    category: "Missing file",
    severity: "error",
    pattern: /could not find file|file not found|cannot find path|no such file|FileNotFoundException|0x80070002/i,
    message: "A required file or path was not found during deployment.",
    recommendation:
      "Confirm the installer is in the Files folder and that paths use $($adtSession.DirFiles). Rebuild the .intunewin so the file is included.",
  },
  {
    category: "Access denied",
    severity: "error",
    pattern: /access (is )?denied|unauthorizedaccess|0x80070005|requires elevation|not have sufficient privileges/i,
    message: "Access denied / insufficient privileges during deployment.",
    recommendation:
      "Run the app in SYSTEM context (Intune device install). Avoid per-user paths and HKCU writes when deploying as SYSTEM.",
  },
  {
    category: "Install switch",
    severity: "warning",
    pattern: /invalid (command line|argument|switch|parameter)|unknown option|usage:|1639/i,
    message: "The installer rejected the provided command line / silent switch.",
    recommendation:
      "Verify the silent switch against vendor documentation or the Packaging Advisor. MSI uses /qn /norestart; EXE switches vary (/S, /silent, --quiet).",
  },
  {
    category: "Restart",
    severity: "warning",
    pattern: /reboot (is )?required|pending reboot|restart your computer|0x8024200D/i,
    message: "A reboot is required or pending.",
    recommendation:
      "Set the install to suppress reboots (REBOOT=ReallySuppress / /norestart) and configure restart behaviour in Intune.",
  },
  {
    category: "Another installation",
    severity: "error",
    pattern: /another installation is (already )?in progress|1618|msiexec.*in progress/i,
    message: "Another Windows Installer transaction is in progress.",
    recommendation:
      "Add a retry, or ensure no other MSI install runs concurrently. Intune may retry automatically.",
  },
  {
    category: "PSADT",
    severity: "error",
    pattern: /\[error\]|severity.*3|Start-ADT\w+.*failed|terminating error/i,
    message: "PSADT logged an error during deployment.",
    recommendation:
      "Open the PSADT log around this line for the failing Start-ADT* command and the underlying exit code.",
  },
];

export interface LogAnalysisResult {
  findings: LogFinding[];
  totalLines: number;
  errorCount: number;
  warningCount: number;
}

/**
 * Scan log text for known failure signatures and return de-duplicated findings.
 */
export function analyzeLog(text: string): LogAnalysisResult {
  const lines = text.split(/\r?\n/);
  const findings: LogFinding[] = [];
  const seen = new Set<string>();

  for (const line of lines) {
    for (const p of PATTERNS) {
      if (p.pattern.test(line)) {
        const key = `${p.category}|${p.message}`;
        if (seen.has(key)) continue;
        seen.add(key);
        findings.push({
          category: p.category,
          severity: p.severity,
          message: p.message,
          recommendation: p.recommendation,
          evidence: line.trim().slice(0, 300),
        });
      }
    }
  }

  findings.sort((a, b) => {
    const order: Record<LogSeverity, number> = { error: 0, warning: 1, info: 2 };
    return order[a.severity] - order[b.severity];
  });

  return {
    findings,
    totalLines: lines.length,
    errorCount: findings.filter((f) => f.severity === "error").length,
    warningCount: findings.filter((f) => f.severity === "warning").length,
  };
}
