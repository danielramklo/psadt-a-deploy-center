// Parse the bundled CHANGELOG.md into structured entries for in-app display.
// CHANGELOG.md is the single source of truth; it is imported as raw text by Vite.
import changelogRaw from "../../CHANGELOG.md?raw";

export interface ChangelogSection {
  title: string; // Added / Changed / Fixed / Known Issues
  items: string[];
}

export interface ChangelogEntry {
  version: string;
  date: string;
  sections: ChangelogSection[];
}

/** Strip markdown emphasis/backticks for clean in-app rendering. */
function cleanInline(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/_([^_]+)_/g, "$1")
    .trim();
}

export function parseChangelog(): ChangelogEntry[] {
  const lines = changelogRaw.split(/\r?\n/);
  const entries: ChangelogEntry[] = [];
  let current: ChangelogEntry | null = null;
  let section: ChangelogSection | null = null;

  for (const line of lines) {
    // Version heading: "## [1.2.0] – 2026-06-29" (en-dash or hyphen)
    const versionMatch = /^##\s*\[([^\]]+)\]\s*[–-]\s*(.+)$/.exec(line.trim());
    if (versionMatch) {
      current = { version: versionMatch[1].trim(), date: versionMatch[2].trim(), sections: [] };
      entries.push(current);
      section = null;
      continue;
    }
    if (!current) continue;

    // Section heading: "### Added"
    const sectionMatch = /^###\s+(.+)$/.exec(line.trim());
    if (sectionMatch) {
      section = { title: sectionMatch[1].trim(), items: [] };
      current.sections.push(section);
      continue;
    }

    // List item: "- ..."
    const itemMatch = /^[-*]\s+(.+)$/.exec(line.trim());
    if (itemMatch && section) {
      const text = cleanInline(itemMatch[1]);
      if (text && !/^_.*_$/.test(itemMatch[1].trim())) {
        section.items.push(text);
      }
    }
  }

  return entries;
}

export function getChangelogEntry(version: string): ChangelogEntry | undefined {
  return parseChangelog().find((e) => e.version === version);
}
