/**
 * PSAppDeployToolkit v4.1.x command/script validation.
 *
 * Two layers:
 *  1. Parameter/semantic checks on generated PSADT commands.
 *  2. A scan for uncommented support text that must never be executable.
 *
 * This runs when a command is generated, when the user clicks "Validate", and
 * before a package is exported.
 */

export type ValidationSeverity = "error" | "warning";

export interface ValidationFinding {
  severity: ValidationSeverity;
  message: string;
  /** 1-based line number within the validated text, when applicable. */
  line?: number;
  rule: string;
}

export interface ValidationResult {
  findings: ValidationFinding[];
  errors: ValidationFinding[];
  warnings: ValidationFinding[];
  valid: boolean;
}

/** Support-text fragments that must always be commented out (or omitted). */
export const FORBIDDEN_UNCOMMENTED_PATTERNS: { rule: string; test: RegExp }[] = [
  { rule: "helptext-phase", test: /^\s*Phase\s*:/i },
  { rule: "helptext-do-not-edit", test: /do not edit core psappdeploytoolkit module files/i },
  { rule: "helptext-dot-source", test: /dot-source this file/i },
  { rule: "helptext-generated-by", test: /^\s*PSADT Studio\s*-\s*Generated script/i },
  { rule: "helptext-install-actions", test: /^\s*(Install|Uninstall|Repair) Actions\b/i },
];

interface LineContext {
  inBlockComment: boolean;
}

/** Determine whether a raw line is "executable" (not a comment / not blank). */
function classifyLine(
  raw: string,
  ctx: LineContext,
): { executable: boolean; text: string } {
  let line = raw;

  // Track block comments <# ... #>
  if (ctx.inBlockComment) {
    if (line.includes("#>")) {
      ctx.inBlockComment = false;
      line = line.slice(line.indexOf("#>") + 2);
    } else {
      return { executable: false, text: raw };
    }
  }
  const blockStart = line.indexOf("<#");
  if (blockStart >= 0) {
    const before = line.slice(0, blockStart);
    if (!line.includes("#>", blockStart)) {
      ctx.inBlockComment = true;
    }
    line = before;
  }

  const trimmed = line.trim();
  if (trimmed === "" || trimmed.startsWith("#")) {
    return { executable: false, text: raw };
  }
  return { executable: true, text: trimmed };
}

/**
 * Find support-text lines that would be executed as code (i.e. not inside a
 * comment). These are the lines that previously broke installs.
 */
export function findUncommentedHelpText(script: string): ValidationFinding[] {
  const findings: ValidationFinding[] = [];
  const ctx: LineContext = { inBlockComment: false };
  const lines = script.split(/\r?\n/);
  lines.forEach((raw, idx) => {
    const { executable, text } = classifyLine(raw, ctx);
    if (!executable) return;
    for (const { rule, test } of FORBIDDEN_UNCOMMENTED_PATTERNS) {
      if (test.test(text)) {
        findings.push({
          severity: "error",
          rule,
          line: idx + 1,
          message: `Uncommented support text found as executable code: "${text}". It must be commented with # or omitted.`,
        });
        break;
      }
    }
  });
  return findings;
}

/**
 * Defender / ASR self-exclusion patterns that PSADT Studio must NEVER emit.
 * An installer or exported package may not try to whitelist itself in Defender.
 */
export const FORBIDDEN_DEFENDER_PATTERNS: { rule: string; test: RegExp; message: string }[] = [
  {
    rule: "defender-asr-exclusion",
    test: /Add-MpPreference\b[^\n]*AttackSurfaceReductionOnlyExclusions/i,
    message:
      "Paket får aldrig lägga till ASR-undantag automatiskt (Add-MpPreference -AttackSurfaceReductionOnlyExclusions).",
  },
  {
    rule: "defender-exclusion-path",
    test: /Add-MpPreference\b[^\n]*ExclusionPath/i,
    message:
      "Paket får aldrig lägga till Defender-mappundantag automatiskt (Add-MpPreference -ExclusionPath).",
  },
  {
    rule: "defender-exclusion-process",
    test: /Add-MpPreference\b[^\n]*ExclusionProcess/i,
    message:
      "Paket får aldrig lägga till Defender-processundantag automatiskt (Add-MpPreference -ExclusionProcess).",
  },
  {
    rule: "defender-disable-rtp",
    test: /Set-MpPreference\b[^\n]*DisableRealtimeMonitoring/i,
    message:
      "Paket får aldrig stänga av Defender realtidsskydd (Set-MpPreference -DisableRealtimeMonitoring).",
  },
];

const FORBIDDEN_MSI_DIRFILE_PATTERNS: { rule: string; test: RegExp; message: string }[] = [
  {
    rule: "msi-filepath-dirfiles-subexpr",
    test: /Start-ADTMsiProcess\b[^\n]*-FilePath\s+\$\(\$adtSession\.DirFiles\)/i,
    message:
      "Start-ADTMsiProcess -FilePath cannot point directly to $($adtSession.DirFiles). Use Join-Path with an explicit MSI file.",
  },
  {
    rule: "msi-filepath-dirfiles-var",
    test: /Start-ADTMsiProcess\b[^\n]*-FilePath\s+`?\$adtSession\.DirFiles\b/i,
    message:
      "Start-ADTMsiProcess -FilePath cannot use $adtSession.DirFiles directly. Use Join-Path with a .msi filename.",
  },
  {
    rule: "msi-filepath-dirfiles-expand",
    test: /Start-ADTMsiProcess\b[^\n]*-FilePath\s+\$\{adtSession\.DirFiles\}/i,
    message:
      "Start-ADTMsiProcess -FilePath cannot use ${adtSession.DirFiles} directly. Use Join-Path with a .msi filename.",
  },
  {
    rule: "msi-filepath-dirfiles-dq",
    test: /Start-ADTMsiProcess\b[^\n]*-FilePath\s+"\$\(\$adtSession\.DirFiles\)"/i,
    message:
      "Start-ADTMsiProcess -FilePath cannot use \"$($adtSession.DirFiles)\". Use Join-Path with a .msi filename.",
  },
  {
    rule: "msi-filepath-dirfiles-sq",
    test: /Start-ADTMsiProcess\b[^\n]*-FilePath\s+'\$\(\$adtSession\.DirFiles\)'/i,
    message:
      "Start-ADTMsiProcess -FilePath cannot use '$($adtSession.DirFiles)'. Use Join-Path with a .msi filename.",
  },
];

/** Validate a single PSADT command line for v4.1.x correctness. */
export function validateCommandLine(line: string): ValidationFinding[] {
  const findings: ValidationFinding[] = [];
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#")) return findings;

  for (const { rule, test, message } of FORBIDDEN_DEFENDER_PATTERNS) {
    if (test.test(trimmed)) {
      findings.push({ severity: "error", rule, message });
    }
  }
  for (const { rule, test, message } of FORBIDDEN_MSI_DIRFILE_PATTERNS) {
    if (test.test(trimmed)) {
      findings.push({ severity: "error", rule, message });
    }
  }

  // ---- Start-ADTMsiProcess ----
  if (/\bStart-ADTMsiProcess\b/.test(trimmed)) {
    const hasFilePath = /-FilePath\b/.test(trimmed);
    const hasProductCode = /-ProductCode\b/.test(trimmed);
    if (hasFilePath && hasProductCode) {
      findings.push({
        severity: "error",
        rule: "msi-filepath-and-productcode",
        message:
          "Start-ADTMsiProcess must not use -FilePath and -ProductCode in the same call.",
      });
    }
    if (/-AdditionalParameters\b/.test(trimmed)) {
      findings.push({
        severity: "error",
        rule: "msi-additionalparameters",
        message:
          "-AdditionalParameters is not a valid PSADT v4.1.x parameter. Use -AdditionalArgumentList.",
      });
    }
    if (!/-Action\b/.test(trimmed)) {
      findings.push({
        severity: "warning",
        rule: "msi-missing-action",
        message: "Start-ADTMsiProcess should specify -Action (Install/Uninstall/Repair).",
      });
    }
    if (!hasFilePath && !hasProductCode && !/-InstalledApplication\b/.test(trimmed)) {
      findings.push({
        severity: "error",
        rule: "msi-missing-reference",
        message:
          "Start-ADTMsiProcess needs one of -FilePath, -ProductCode or -InstalledApplication.",
      });
    }
    if (/-ArgumentList\b/.test(trimmed)) {
      findings.push({
        severity: "warning",
        rule: "msi-argumentlist-override",
        message:
          "-ArgumentList replaces PSADT's default MSI arguments. Make sure this is intentional; for extra properties use -AdditionalArgumentList.",
      });
    }
  }

  return findings;
}

export interface ScriptValidationOptions {
  /** When true, an EXE/MSI install with no silent args produces a warning. */
  expectSilent?: boolean;
}

/** Validate a multi-line generated script body or full Invoke script. */
export function validateGeneratedScript(
  script: string,
  options: ScriptValidationOptions = {},
): ValidationResult {
  const findings: ValidationFinding[] = [];

  findings.push(...findUncommentedHelpText(script));

  const ctx: LineContext = { inBlockComment: false };
  const lines = script.split(/\r?\n/);
  let sawExeInstall = false;
  let exeHasArgs = false;

  lines.forEach((raw, idx) => {
    const { executable, text } = classifyLine(raw, ctx);
    if (!executable) return;
    for (const f of validateCommandLine(text)) {
      findings.push({ ...f, line: idx + 1 });
    }
    if (/\bStart-ADTProcess\b/.test(text) && !/Get-ADTPowerShellProcessPath/.test(text)) {
      sawExeInstall = true;
      if (/-ArgumentList\b/.test(text)) exeHasArgs = true;
    }
  });

  if (options.expectSilent && sawExeInstall && !exeHasArgs) {
    findings.push({
      severity: "warning",
      rule: "exe-no-silent-args",
      message:
        "EXE install has no -ArgumentList. A silent switch is normally required for unattended Intune/SCCM deployment.",
    });
  }

  const errors = findings.filter((f) => f.severity === "error");
  const warnings = findings.filter((f) => f.severity === "warning");
  return { findings, errors, warnings, valid: errors.length === 0 };
}

export function summarizeValidation(result: ValidationResult): string {
  if (result.valid && result.warnings.length === 0) return "Validerat – inga problem.";
  const parts: string[] = [];
  if (result.errors.length) parts.push(`${result.errors.length} fel`);
  if (result.warnings.length) parts.push(`${result.warnings.length} varning(ar)`);
  return parts.join(", ");
}
