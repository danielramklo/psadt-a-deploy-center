import { useMemo, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { useApp } from "../../store/AppContext";
import { Icon } from "../Icon";
import { openPathSafely } from "../../utils/safeOpen";
import { showToast } from "../../utils/toast";
import {
  analyzePsadtPackageFolder,
  savePackageLibraryEntry,
  writeTextFile,
  type DiscoveredPackage,
  type RepositoryScanResult,
} from "../../services/tauriClient";
import { createEmptyPackage, createPackageId, serializePackage } from "../../core/packageFactory";
import { ensureDefaultRegistryDetection } from "../../core/registryDetection";
import { PACKAGE_JSON_FILENAME } from "../../types/package";

type RepoFilter = "all" | "notInLibrary" | "missingMetadata" | "hasIntuneWin" | "needsRepair";

function hasDeployJson(pkg: DiscoveredPackage): boolean {
  return pkg.hasDeployCenterJson || pkg.hasPackageForgeJson;
}

function matchesFilter(pkg: DiscoveredPackage, filter: RepoFilter): boolean {
  switch (filter) {
    case "notInLibrary":
      return !pkg.inLibrary;
    case "missingMetadata":
      return !hasDeployJson(pkg);
    case "hasIntuneWin":
      return pkg.hasIntuneWin;
    case "needsRepair":
      return Boolean(pkg.needsMetadataRepair);
    default:
      return true;
  }
}

async function createDeployCenterJson(
  pkg: DiscoveredPackage,
  companyName: string,
): Promise<string> {
  const draft = createEmptyPackage();
  draft.id = createPackageId();
  draft.metadata.applicationName = pkg.application;
  draft.metadata.version = pkg.version;
  draft.metadata.publisher = pkg.publisher || pkg.vendor;
  draft.repositoryTag = pkg.repositoryTag;
  draft.lastExportPath = pkg.packageRoot;
  draft.projectPath = `${pkg.packageRoot}\\SupportFiles\\${PACKAGE_JSON_FILENAME}`;
  draft.registryTracking.companyName = companyName;
  draft.detectionRules = ensureDefaultRegistryDetection(
    draft.detectionRules,
    companyName,
    draft.metadata.applicationName,
    draft.metadata.version,
  );
  const json = serializePackage(draft);
  const rootPath = `${pkg.packageRoot}\\${PACKAGE_JSON_FILENAME}`;
  const supportPath = `${pkg.packageRoot}\\SupportFiles\\${PACKAGE_JSON_FILENAME}`;
  await writeTextFile(rootPath, json);
  await writeTextFile(supportPath, json);
  return rootPath;
}

export function ForgeRepository() {
  const { settings, updateSettings, scanRepositoryRoot, refreshLibrary, openPackageDetail } =
    useApp();
  const [scanning, setScanning] = useState(false);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<RepositoryScanResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<RepoFilter>("all");

  const root = settings.repositoryRoot;

  const pickRoot = async () => {
    const selected = await open({ directory: true, multiple: false });
    if (selected && typeof selected === "string") {
      updateSettings((s) => ({ ...s, repositoryRoot: selected }));
    }
  };

  const scan = async () => {
    if (!root?.trim()) {
      showToast("Select a repository root folder first.", "warn");
      return;
    }
    setScanning(true);
    setError(null);
    try {
      const res = await scanRepositoryRoot(root);
      setResult(res);
    } catch (err) {
      setError(String(err));
    } finally {
      setScanning(false);
    }
  };

  const importFolder = async () => {
    const selected = await open({ directory: true, multiple: false });
    if (!selected || typeof selected !== "string") return;
    setImporting(true);
    try {
      const analyzed = await analyzePsadtPackageFolder(selected);
      await importDiscoveredPackage(analyzed, true);
      if (root?.trim()) {
        const res = await scanRepositoryRoot(root);
        setResult(res);
      }
    } catch (err) {
      showToast(String(err), "error");
    } finally {
      setImporting(false);
    }
  };

  const importDiscoveredPackage = async (pkg: DiscoveredPackage, openAfter = false) => {
    if (!hasDeployJson(pkg)) {
      await createDeployCenterJson(pkg, settings.companyName || "Ramklo");
      showToast(`Created ${PACKAGE_JSON_FILENAME} for ${pkg.application}.`, "success");
    }
    const entry = {
      id: createPackageId(),
      applicationName: pkg.application,
      publisher: pkg.publisher || pkg.vendor,
      currentVersion: pkg.version,
      previousVersions: [] as string[],
      productCode: "",
      upgradeCode: "",
      sourceInstallerPath: pkg.installerFiles[0]
        ? `${pkg.packageRoot}\\Files\\${pkg.installerFiles[0]}`
        : "",
      outputPath: pkg.packageRoot,
      lastBuildDate: new Date().toISOString().slice(0, 10),
      lastBuildStatus: "Imported",
      detectionMethod: "Registry Tracking + Exact Version",
      detectionStatus: pkg.version
        ? `InstallStatus = Installed, Version = ${pkg.version}`
        : "InstallStatus = Installed",
      iconPath: "",
      description: "",
      packageProjectPath: pkg.deployCenterJsonPath || `${pkg.packageRoot}\\${PACKAGE_JSON_FILENAME}`,
      repositoryTag: pkg.repositoryTag,
      installerType: pkg.installerFiles[0]?.split(".").pop()?.toLowerCase() ?? "",
      intuneWinPath: "",
      lastBuildDurationMs: 0,
    };
    await savePackageLibraryEntry(entry);
    await refreshLibrary();
    showToast(`${pkg.application} imported to Package Library.`, "success");
    if (openAfter) {
      await openPackageDetail(entry);
    }
  };

  const filtered = useMemo(() => {
    const packages = result?.packages ?? [];
    return packages.filter((pkg) => matchesFilter(pkg, filter));
  }, [result, filter]);

  const summary = result?.summary ?? {
    validPackages: 0,
    inLibrary: 0,
    missingDeployCenterJson: 0,
    withIntuneWin: 0,
    needsMetadataRepair: 0,
  };

  const filters: { id: RepoFilter; label: string }[] = [
    { id: "all", label: "All" },
    { id: "notInLibrary", label: "Not in Library" },
    { id: "missingMetadata", label: "Missing Metadata" },
    { id: "hasIntuneWin", label: "Has IntuneWin" },
    { id: "needsRepair", label: "Needs Repair" },
  ];

  return (
    <div className="forge-repository">
      <p className="page-help">
        Scan a folder structure and import existing PSADT packages into your library.
      </p>

      <section className="panel">
        <h3>Repository Root</h3>
        <p className="muted">
          Point to a folder containing PSADT deployment packages. The scanner finds valid package
          roots (folders with Invoke-AppDeployToolkit, Files, SupportFiles, PSAppDeployToolkit and
          Config).
        </p>
        <div className="path-row">
          <input
            type="text"
            value={root}
            placeholder="D:\\Packages or \\\\Server\\Applications"
            onChange={(e) => updateSettings((s) => ({ ...s, repositoryRoot: e.target.value }))}
          />
          <button type="button" className="btn btn-secondary" onClick={() => void pickRoot()}>
            Browse…
          </button>
          <button type="button" className="btn btn-primary" onClick={() => void scan()} disabled={scanning}>
            <Icon name="search" size={14} /> {scanning ? "Scanning…" : "Scan Repository"}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void importFolder()}
            disabled={importing}
          >
            <Icon name="plus" size={14} />{" "}
            {importing ? "Importing…" : "Import Existing PSADT Package"}
          </button>
        </div>
      </section>

      {error && <div className="alert error">{error}</div>}

      {result && (
        <>
          <section className="panel">
            <h3>Scan Results Summary</h3>
            <div className="stat-grid compact">
              <div className="stat-card">
                <div>
                  <div className="stat-label">Valid PSADT packages</div>
                  <div className="stat-value">{summary.validPackages}</div>
                </div>
              </div>
              <div className="stat-card">
                <div>
                  <div className="stat-label">Already in library</div>
                  <div className="stat-value">{summary.inLibrary}</div>
                </div>
              </div>
              <div className="stat-card">
                <div>
                  <div className="stat-label">Missing deploycenter.json</div>
                  <div className="stat-value">{summary.missingDeployCenterJson}</div>
                </div>
              </div>
              <div className="stat-card">
                <div>
                  <div className="stat-label">With IntuneWin</div>
                  <div className="stat-value">{summary.withIntuneWin}</div>
                </div>
              </div>
              <div className="stat-card">
                <div>
                  <div className="stat-label">Needs metadata repair</div>
                  <div className="stat-value">{summary.needsMetadataRepair}</div>
                </div>
              </div>
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <h3>Discovered Packages ({filtered.length})</h3>
              <span className="muted">{result.message}</span>
            </div>
            <div className="filter-row">
              {filters.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`btn btn-ghost btn-sm ${filter === item.id ? "active-filter" : ""}`}
                  onClick={() => setFilter(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="forge-table-wrap">
              <table className="forge-table">
                <thead>
                  <tr>
                    <th>Application</th>
                    <th>Version</th>
                    <th>Publisher</th>
                    <th>Package Root</th>
                    <th>Repository Tag</th>
                    <th>Installer</th>
                    <th>deploycenter.json</th>
                    <th>IntuneWin</th>
                    <th>In Library</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((p) => (
                    <tr key={p.packageRoot}>
                      <td className="strong">{p.application || "—"}</td>
                      <td>{p.version || "—"}</td>
                      <td>{p.publisher || p.vendor || "—"}</td>
                      <td className="mono small">{p.packageRoot}</td>
                      <td>{p.repositoryTag || "—"}</td>
                      <td>{p.installerFiles[0] ?? "—"}</td>
                      <td>{hasDeployJson(p) ? "Yes" : "No"}</td>
                      <td>{p.hasIntuneWin ? "Yes" : "—"}</td>
                      <td>{p.inLibrary ? "Yes" : "No"}</td>
                      <td>
                        <div className="row-actions">
                          {!p.inLibrary && (
                            <button
                              type="button"
                              className="btn btn-ghost"
                              onClick={() => void importDiscoveredPackage(p)}
                            >
                              Import
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-ghost"
                            onClick={() =>
                              void openPathSafely(p.packageRoot, "folder", "Open Folder")
                            }
                          >
                            Open Folder
                          </button>
                          {!hasDeployJson(p) && (
                            <button
                              type="button"
                              className="btn btn-ghost"
                              onClick={() =>
                                void createDeployCenterJson(p, settings.companyName || "Ramklo")
                                  .then(() => showToast("deploycenter.json created.", "success"))
                                  .then(() => scan())
                                  .catch((err) => showToast(String(err), "error"))
                              }
                            >
                              Create deploycenter.json
                            </button>
                          )}
                          {p.needsMetadataRepair && (
                            <button
                              type="button"
                              className="btn btn-ghost"
                              title="Review package metadata in Package Library after import"
                              onClick={() => void importDiscoveredPackage(p, true)}
                            >
                              Repair Metadata
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
