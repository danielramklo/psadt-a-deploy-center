import type { VersionCheckResult } from "./index";

const KNOWN: Record<string, { publisher?: string; latest: string }> = {
  "7-zip": { latest: "26.01" },
  "7zip": { latest: "26.01" },
  "notepad++": { publisher: "notepad++", latest: "8.8.5" },
  "google chrome": { publisher: "google", latest: "138.0.0.0" },
  "mozilla firefox": { latest: "140.0" },
  vlc: { latest: "3.0.21" },
};

function normalize(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9+]/g, "");
}

function compareVersions(a: string, b: string): number {
  const pa = a.split(/[.\-]/).map((x) => parseInt(x, 10) || 0);
  const pb = b.split(/[.\-]/).map((x) => parseInt(x, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export function checkKnownAppVersion(
  applicationName: string,
  _publisher: string,
  currentVersion: string,
): VersionCheckResult {
  const key = normalize(applicationName);
  const entry = KNOWN[key] ?? Object.entries(KNOWN).find(([k]) => key.includes(k))?.[1];
  if (!entry) {
    return {
      currentVersion,
      latestKnownVersion: null,
      updateAvailable: false,
      message: "Ingen känd app i statisk lista.",
      source: "staticKnownApps",
    };
  }
  const cmp = compareVersions(currentVersion, entry.latest);
  const updateAvailable = cmp < 0;
  return {
    currentVersion,
    latestKnownVersion: entry.latest,
    updateAvailable,
    message: updateAvailable
      ? `Ny version hittad: ${entry.latest}`
      : "Du har senaste kända version",
    source: "staticKnownApps",
  };
}
