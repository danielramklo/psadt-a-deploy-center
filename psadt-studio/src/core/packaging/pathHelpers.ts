/** Path / staging / quoting helpers for advanced packaging. */

const PER_USER_MARKERS = [
  "$env:localappdata",
  "%localappdata%",
  "\\appdata\\local",
  "\\appdata\\roaming",
  "$env:appdata",
  "%appdata%",
  "\\users\\",
];

export function looksPerUser(path: string | undefined): boolean {
  if (!path) return false;
  const lower = path.toLowerCase();
  return PER_USER_MARKERS.some((m) => lower.includes(m));
}

export function looksPerMachine(path: string | undefined): boolean {
  if (!path) return false;
  const lower = path.toLowerCase();
  return (
    lower.includes("program files") ||
    lower.includes("$env:programfiles") ||
    lower.includes("%programfiles%") ||
    lower.includes("programdata") ||
    lower.includes("$env:programdata") ||
    lower.includes("%programdata%")
  );
}

export function isUnc(path: string | undefined): boolean {
  if (!path) return false;
  const v = path.trim();
  return v.startsWith("\\\\") || v.startsWith("//");
}

export function sanitizeSegment(value: string): string {
  return value
    .trim()
    .replace(/[\\/:*?"<>|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Recommended local staging path under ProgramData for robust endpoint deploy. */
export function recommendedStagingPath(companyName: string, appName: string): string {
  const company = sanitizeSegment(companyName || "CompanyName") || "CompanyName";
  const app = sanitizeSegment(appName || "App") || "App";
  return `C:\\ProgramData\\${company}\\${app}`;
}

export function programDataStagingExpr(companyName: string, appName: string): string {
  const company = sanitizeSegment(companyName || "CompanyName") || "CompanyName";
  const app = sanitizeSegment(appName || "App") || "App";
  return `${company}\\${app}`;
}

/** Wrap a PowerShell value so embedded quotes survive Start-Process -ArgumentList. */
export function escapedPsQuote(expression: string): string {
  return "`\"" + expression + "`\"";
}
