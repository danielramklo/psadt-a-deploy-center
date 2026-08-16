import { save, open } from "@tauri-apps/plugin-dialog";
import {
  loadAppConfig,
  saveAppConfig,
  loadPackageLibrary,
  savePackageLibraryEntry,
  readTextFile,
  writeTextFile,
  type AppConfig,
  type PackageLibraryEntry,
} from "./tauriClient";
import { APP_VERSION } from "../version";

const BACKUP_KIND = "psadt-deploy-center-backup";

export interface DeployCenterBackup {
  kind: typeof BACKUP_KIND;
  appVersion: string;
  exportedAt: string;
  config: AppConfig;
  library: PackageLibraryEntry[];
}

/** Export config + package library to a single JSON file chosen by the user. */
export async function exportBackup(): Promise<string | null> {
  const [config, library] = await Promise.all([loadAppConfig(), loadPackageLibrary()]);
  const backup: DeployCenterBackup = {
    kind: BACKUP_KIND,
    appVersion: APP_VERSION,
    exportedAt: new Date().toISOString(),
    config,
    library: library.packages,
  };

  const stamp = new Date().toISOString().slice(0, 10);
  const dest = await save({
    title: "Export DeployCenter backup",
    defaultPath: `deploycenter-backup-${stamp}.json`,
    filters: [{ name: "JSON", extensions: ["json"] }],
  });
  if (!dest) return null;

  await writeTextFile(dest, JSON.stringify(backup, null, 2));
  return dest;
}

export interface ImportResult {
  configRestored: boolean;
  packagesRestored: number;
}

/** Import a backup file and restore config + library entries. */
export async function importBackup(): Promise<ImportResult | null> {
  const src = await open({
    title: "Import DeployCenter backup",
    multiple: false,
    directory: false,
    filters: [{ name: "JSON", extensions: ["json"] }],
  });
  if (!src || typeof src !== "string") return null;

  const text = await readTextFile(src);
  let parsed: Partial<DeployCenterBackup>;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("The selected file is not valid JSON.");
  }

  if (parsed.kind !== BACKUP_KIND || !parsed.config) {
    throw new Error("This file is not a valid DeployCenter backup.");
  }

  await saveAppConfig(parsed.config as AppConfig);

  let packagesRestored = 0;
  for (const entry of parsed.library ?? []) {
    try {
      await savePackageLibraryEntry(entry);
      packagesRestored += 1;
    } catch {
      // Skip entries that fail to restore; continue with the rest.
    }
  }

  return { configRestored: true, packagesRestored };
}
