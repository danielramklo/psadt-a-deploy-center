/**
 * Helpers for emitting *safe* comment text into generated PowerShell.
 *
 * CRITICAL: PSADT Studio must never write plain support text (titles,
 * instructions, info messages) as executable PowerShell. Every non-code line
 * that goes into a generated script MUST be produced through these helpers so
 * it is always prefixed with `#`.
 */

/** Comment out a single line of free text. Never returns an uncommented line. */
export function commentLine(text: string): string {
  const trimmed = text.replace(/\r?\n/g, " ");
  return trimmed.length ? `# ${trimmed}` : "#";
}

/**
 * Render a banner comment block:
 *
 * # ================================================
 * # <title>
 * # ================================================
 * # <line 1>
 * # <line 2>
 */
export function renderCommentBlock(title: string, lines?: string[]): string {
  const bar = `# ${"=".repeat(48)}`;
  const out = [bar, commentLine(title), bar];
  if (lines && lines.length) {
    for (const line of lines) out.push(commentLine(line));
  }
  return out.join("\n");
}
