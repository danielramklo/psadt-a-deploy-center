import { checkKnownAppVersion } from "./staticKnownAppsProvider";
import { checkWingetVersion } from "./wingetProvider";

export interface VersionCheckResult {
  currentVersion: string;
  latestKnownVersion: string | null;
  updateAvailable: boolean;
  message: string;
  source: string;
}

export async function checkPackageVersion(
  applicationName: string,
  publisher: string,
  currentVersion: string,
): Promise<VersionCheckResult> {
  const winget = await checkWingetVersion(applicationName, currentVersion);
  if (winget.latestKnownVersion) return winget;

  const known = checkKnownAppVersion(applicationName, publisher, currentVersion);
  if (known.latestKnownVersion) return known;

  return {
    currentVersion,
    latestKnownVersion: null,
    updateAvailable: false,
    message: "Du har senaste kända version (ingen extern källa hittades).",
    source: "Ingen provider",
  };
}
