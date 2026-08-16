/**
 * Parse Microsoft Defender Operational event-log output to identify ASR
 * blockings. Works on text the user pastes (from Get-WinEvent) or on the
 * contents of an exported log file.
 *
 * PSADT Studio only diagnoses and suggests. It never changes Defender or
 * Intune policy.
 */

import { findAsrRule, asrRuleName, ASR_EVENT_IDS } from "./asrRules";
import { looksCreatedByStudio } from "./exeSecurity";

export type AsrAction = "blocked" | "audited" | "warned" | "unknown";

export interface AsrEventFinding {
  ruleGuid: string;
  ruleName: string;
  action: AsrAction;
  blockedPath: string;
  fileName: string;
  processPath: string;
  createdByStudio: boolean;
  suggestion: string;
  eventId?: number;
}

export interface AsrDiagnosticsResult {
  findings: AsrEventFinding[];
  parsedBlocks: number;
  message: string;
}

/** The command we show the user to collect ASR events. */
export const ASR_EVENT_QUERY = `Get-WinEvent -LogName 'Microsoft-Windows-Windows Defender/Operational' |
    Where-Object { $_.Id -in 1121,1122,1125 } |
    Select-Object -First 20 TimeCreated, Id, Message |
    Format-List`;

const GUID_RE = /\b([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})\b/;
const PATH_RE = /\b([a-zA-Z]:\\[^\r\n"|]+?\.(?:exe|dll|ps1|vbs|js|com|scr|msi))\b/i;
const EVENT_ID_RE = /(?:Event\s*ID|^\s*Id)\s*[:=]\s*(\d{3,4})/im;

function actionFromText(block: string): AsrAction {
  const lower = block.toLowerCase();
  if (lower.includes("block")) return "blocked";
  if (lower.includes("audit")) return "audited";
  if (lower.includes("warn")) return "warned";
  return "unknown";
}

function pathLabeled(block: string, label: RegExp): string {
  const m = block.match(label);
  return m ? m[1].trim() : "";
}

function fileNameOf(p: string): string {
  if (!p) return "";
  const parts = p.split(/[\\/]/);
  return parts[parts.length - 1] || p;
}

function suggestionFor(guid: string, createdByStudio: boolean): string {
  const rule = findAsrRule(guid);
  if (rule?.blocksUnknownExecutables) {
    if (createdByStudio) {
      return "Filen verkar skapad av PSADT Studio. Lös i första hand med kodsignering i releaseflödet och undvik onödiga osignerade wrapper-EXE. Om ett undantag ändå krävs: använd per-rule exclusion för exakt fil, inte hel mapp.";
    }
    return "Verifiera filens digitala signatur och SHA-256. Signera egna binärer. Om undantag krävs: använd per-rule exclusion för exakt blockerad fil i stället för en generell sökväg.";
  }
  return "Identifiera regeln och den blockerade filen, verifiera signatur/SHA-256 och dokumentera. Lägg inte breda mappundantag som standard.";
}

/**
 * Split pasted Get-WinEvent / Format-List output into per-event blocks and
 * extract ASR findings. Tolerant of varying formats.
 */
export function parseAsrEvents(text: string): AsrDiagnosticsResult {
  if (!text.trim()) {
    return { findings: [], parsedBlocks: 0, message: "Ingen loggtext angiven." };
  }

  // Format-List separates records with a blank line; also split on TimeCreated.
  const rawBlocks = text
    .split(/\r?\n\s*\r?\n|(?=TimeCreated\s*[:=])/)
    .map((b) => b.trim())
    .filter(Boolean);

  const findings: AsrEventFinding[] = [];

  for (const block of rawBlocks) {
    const guidMatch = block.match(GUID_RE);
    if (!guidMatch) continue;
    const guid = guidMatch[1];
    // Only treat as ASR if the GUID is a known ASR rule, OR the block clearly
    // mentions Attack Surface Reduction.
    const isKnown = Boolean(findAsrRule(guid));
    const mentionsAsr = /attack surface reduction|asr/i.test(block);
    if (!isKnown && !mentionsAsr) continue;

    const blockedPath =
      pathLabeled(block, /Path\s*[:=]\s*([^\r\n]+)/i).match(/[a-zA-Z]:\\.+/)?.[0] ??
      block.match(PATH_RE)?.[1] ??
      "";
    const processPath = pathLabeled(block, /Process Name\s*[:=]\s*([^\r\n]+)/i);
    const eventIdRaw = block.match(EVENT_ID_RE)?.[1];
    const eventId = eventIdRaw ? Number(eventIdRaw) : undefined;
    const createdByStudio = looksCreatedByStudio(blockedPath || processPath);

    findings.push({
      ruleGuid: guid,
      ruleName: asrRuleName(guid),
      action: actionFromText(block),
      blockedPath,
      fileName: fileNameOf(blockedPath),
      processPath,
      createdByStudio,
      suggestion: suggestionFor(guid, createdByStudio),
      eventId: eventId && (ASR_EVENT_IDS as readonly number[]).includes(eventId) ? eventId : undefined,
    });
  }

  return {
    findings,
    parsedBlocks: rawBlocks.length,
    message: findings.length
      ? `${findings.length} ASR-händelse(r) identifierade.`
      : "Inga ASR-blockeringar kunde identifieras i texten.",
  };
}
