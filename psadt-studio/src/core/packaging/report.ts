import type {
  PackagingAnalysis,
  PackagingChecklistItem,
  PackagingInput,
  PackagingWarning,
} from "../../types/packagingAnalysis";
import { detectionTypeLabel } from "./detectionScript";
import { exitBehaviorLabel } from "./exitCodes";

function contextSourceLabel(analysis: PackagingAnalysis): string {
  switch (analysis.silentSource.confidence) {
    case "vendor-confirmed":
      return "Officiell dokumentation";
    case "external-confirmed":
      return "Extern källa";
    case "generic":
      return "Generisk heuristik";
    default:
      return "Osäker";
  }
}

function warningLine(w: PackagingWarning): string {
  const icon = w.severity === "critical" ? "🔴" : w.severity === "warning" ? "🟠" : "🔵";
  const rec = w.recommendation ? ` _Rekommendation: ${w.recommendation}_` : "";
  return `- ${icon} **${w.title}** – ${w.detail}${rec}`;
}

/** Build a copy-as-Markdown packaging report. */
export function buildPackagingReportMarkdown(
  input: PackagingInput,
  analysis: PackagingAnalysis,
  checklist?: PackagingChecklistItem[],
): string {
  const lines: string[] = [];

  lines.push(`# Paketeringsrapport`);
  lines.push("");
  lines.push(`**Program:** ${analysis.appName}`);
  if (analysis.vendor) lines.push(`**Tillverkare:** ${analysis.vendor}`);
  if (analysis.version) lines.push(`**Version:** ${analysis.version}`);
  lines.push(`**Typ:** ${analysis.installerType.toUpperCase()}`);
  lines.push(`**Installationskälla:** ${contextSourceLabel(analysis)} (${analysis.silentSource.source})`);
  lines.push(`**Rekommenderad körning:** ${analysis.recommendedContext.toUpperCase()}`);
  lines.push(
    `**Rekommenderad installationsmodell:** ${analysis.recommendedScope === "machine" ? "Per-machine" : "Per-user"}`,
  );
  lines.push(
    `**Licensfil:** ${
      analysis.requiresLicenseFile
        ? analysis.recommendedStagingPath
          ? `Kopieras lokalt till ${analysis.recommendedStagingPath}`
          : "Krävs"
        : "Krävs ej"
    }`,
  );
  if (input.serverAddress) lines.push(`**Server:** ${input.serverAddress}`);
  const special: string[] = [];
  if (analysis.requiresSystemProfileDesktop)
    special.push("Skapa systemprofile\\Desktop vid SYSTEM/Intune LocalSystem");
  if (analysis.requiresPreCopy) special.push("Pre-copy av filer före installation");
  if (analysis.requiresNetworkAccess) special.push("Nätverks-/UNC-beroende");
  lines.push(`**Särskilda krav:** ${special.length ? special.join("; ") : "Inga"}`);
  lines.push("");

  // Silent source
  lines.push(`## Tyst installation`);
  lines.push(`- Status: **${analysis.silentSource.statusLabel}**`);
  lines.push(`- Switch: \`${analysis.silentSource.silentSwitch || "(okänd)"}\``);
  lines.push(`- Källa: ${analysis.silentSource.source}`);
  if (analysis.silentSource.sourceUrl) lines.push(`- Länk: ${analysis.silentSource.sourceUrl}`);
  lines.push(`- Not: ${analysis.silentSource.notes}`);
  lines.push("");

  // Risks
  lines.push(`## Risker & varningar`);
  if (analysis.warnings.length === 0) {
    lines.push(`- Inga särskilda risker upptäckta.`);
  } else {
    for (const w of analysis.warnings) lines.push(warningLine(w));
  }
  lines.push("");

  // Steps
  if (analysis.preInstallSteps.length > 0) {
    lines.push(`## Pre-Install`);
    for (const s of analysis.preInstallSteps) lines.push(`- ${s.description}`);
    lines.push("");
  }
  lines.push(`## Install`);
  lines.push(`- Kommando/switch: \`${analysis.installCommand}\``);
  lines.push("");
  if (analysis.uninstallCommand) {
    lines.push(`## Uninstall`);
    lines.push(`- \`${analysis.uninstallCommand}\``);
    lines.push("");
  }

  // Detection
  lines.push(`## Detection`);
  for (const r of analysis.detectionRules) {
    const verify = r.mustVerifyAfterTest ? " _(måste verifieras efter testinstallation)_" : "";
    lines.push(`- ${detectionTypeLabel(r.type)}: \`${r.value}\`${verify}`);
  }
  lines.push("");

  // Intune
  if (analysis.intuneInstructions) {
    const it = analysis.intuneInstructions;
    lines.push(`## Intune`);
    lines.push(`- App type: ${it.appType}`);
    lines.push(`- Install behavior: ${it.installBehavior}`);
    lines.push(`- Device restart behavior: ${it.restartBehavior}`);
    lines.push(`- OS: ${it.operatingSystem}`);
    lines.push(`- Arkitektur: ${it.architecture}`);
    lines.push(`- Install command:`);
    lines.push("```");
    lines.push(it.installCommand);
    lines.push("```");
    lines.push(`- Uninstall command:`);
    lines.push("```");
    lines.push(it.uninstallCommand);
    lines.push("```");
    for (const n of it.notes) lines.push(`- ${n}`);
    lines.push("");
  }

  // SCCM
  if (analysis.sccmInstructions) {
    const sc = analysis.sccmInstructions;
    lines.push(`## SCCM / MECM`);
    lines.push(`- Deployment type: ${sc.deploymentType}`);
    lines.push(`- Installation behavior: ${sc.installationBehavior}`);
    lines.push(`- Logon requirement: ${sc.logonRequirement}`);
    lines.push(`- Program visibility: ${sc.programVisibility}`);
    lines.push(`- Max run time: ${sc.maxRunTimeMinutes} min`);
    lines.push(`- Install command:`);
    lines.push("```");
    lines.push(sc.installCommand);
    lines.push("```");
    lines.push(`- Uninstall command:`);
    lines.push("```");
    lines.push(sc.uninstallCommand);
    lines.push("```");
    lines.push(`- Detection: ${sc.detectionMethods.join(", ")}`);
    lines.push(`- Rekommenderad: ${sc.recommendedCollection}, ${sc.recommendedPurpose}`);
    for (const n of sc.notes) lines.push(`- ${n}`);
    lines.push("");
  }

  // Exit codes
  lines.push(`## Exit codes`);
  lines.push(`| Code | Betydelse | Intune | SCCM |`);
  lines.push(`|------|-----------|--------|------|`);
  for (const e of analysis.exitCodes) {
    lines.push(
      `| ${e.code} | ${e.meaning} | ${exitBehaviorLabel(e.intuneBehavior)} | ${exitBehaviorLabel(e.sccmBehavior)} |`,
    );
  }
  lines.push("");

  // Sources
  lines.push(`## Källhänvisningar`);
  for (const s of analysis.sourceReferences) {
    const link = s.url ? ` (${s.url})` : "";
    lines.push(`- **${s.label}** – ${s.detail}${link}`);
  }
  lines.push("");

  // Checklist
  if (checklist && checklist.length > 0) {
    lines.push(`## Checklista`);
    for (const c of checklist) {
      const box = c.status === "ok" ? "[x]" : "[ ]";
      lines.push(`- ${box} ${c.label} — ${c.detail}`);
    }
    lines.push("");
  }

  lines.push(`---`);
  lines.push(`_Genererad av PSADT Studio – Avancerad paketering._`);

  return lines.join("\n");
}
