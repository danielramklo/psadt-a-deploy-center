import type { PsadtStudioPackage } from "../types/package";

export type DiffOp = "equal" | "added" | "removed";

export interface DiffLine {
  op: DiffOp;
  text: string;
}

/**
 * Line-based diff using a longest-common-subsequence backtrack.
 * Suitable for comparing two generated scripts.
 */
export function diffLines(a: string, b: string): DiffLine[] {
  const left = a.replace(/\r\n/g, "\n").split("\n");
  const right = b.replace(/\r\n/g, "\n").split("\n");
  const n = left.length;
  const m = right.length;

  // LCS length table.
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i][j] = left[i] === right[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }

  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (left[i] === right[j]) {
      out.push({ op: "equal", text: left[i] });
      i++;
      j++;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      out.push({ op: "removed", text: left[i] });
      i++;
    } else {
      out.push({ op: "added", text: right[j] });
      j++;
    }
  }
  while (i < n) out.push({ op: "removed", text: left[i++] });
  while (j < m) out.push({ op: "added", text: right[j++] });
  return out;
}

export interface FieldDiff {
  label: string;
  previous: string;
  next: string;
  changed: boolean;
}

function field(label: string, previous: string, next: string): FieldDiff {
  const p = previous ?? "";
  const n = next ?? "";
  return { label, previous: p || "—", next: n || "—", changed: p !== n };
}

/**
 * Compare the meaningful, version-relevant fields between two package snapshots.
 */
export function diffPackages(prev: PsadtStudioPackage, next: PsadtStudioPackage): FieldDiff[] {
  const prevDetection = prev.detectionRules
    .filter((r) => r.enabled)
    .map((r) => r.label)
    .join("; ");
  const nextDetection = next.detectionRules
    .filter((r) => r.enabled)
    .map((r) => r.label)
    .join("; ");

  return [
    field("Version", prev.metadata.version, next.metadata.version),
    field("Publisher", prev.metadata.publisher, next.metadata.publisher),
    field("Architecture", prev.metadata.architecture, next.metadata.architecture),
    field("ProductCode", prev.msiMetadata?.productCode ?? "", next.msiMetadata?.productCode ?? ""),
    field("UpgradeCode", prev.msiMetadata?.upgradeCode ?? "", next.msiMetadata?.upgradeCode ?? ""),
    field("Install args (MSI)", prev.arguments.install.msiArguments, next.arguments.install.msiArguments),
    field("Install args (EXE)", prev.arguments.install.exeSilentArguments, next.arguments.install.exeSilentArguments),
    field("Install properties", prev.arguments.install.customProperties, next.arguments.install.customProperties),
    field("Uninstall args (MSI)", prev.arguments.uninstall.msiArguments, next.arguments.uninstall.msiArguments),
    field("Uninstall args (EXE)", prev.arguments.uninstall.exeUninstallArguments, next.arguments.uninstall.exeUninstallArguments),
    field("Detection rules", prevDetection, nextDetection),
    field("Registry tracking", prev.registryTracking.enabled ? "Enabled" : "Disabled", next.registryTracking.enabled ? "Enabled" : "Disabled"),
  ];
}

/**
 * Compare two dotted version strings. Returns 1 if a > b, -1 if a < b, 0 equal.
 * Falls back to string comparison for non-numeric segments.
 */
export function compareVersions(a: string, b: string): number {
  const pa = a.split(/[.\-+]/).map((s) => s.trim());
  const pb = b.split(/[.\-+]/).map((s) => s.trim());
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const na = parseInt(pa[i] ?? "0", 10);
    const nb = parseInt(pb[i] ?? "0", 10);
    const aNum = !Number.isNaN(na);
    const bNum = !Number.isNaN(nb);
    if (aNum && bNum) {
      if (na > nb) return 1;
      if (na < nb) return -1;
    } else {
      const sa = pa[i] ?? "";
      const sb = pb[i] ?? "";
      if (sa > sb) return 1;
      if (sa < sb) return -1;
    }
  }
  return 0;
}
