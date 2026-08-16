import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { open, save } from "@tauri-apps/plugin-dialog";
import { useSetup } from "./SetupContext";
import {
  createEmptyPackage,
  deserializePackage,
  serializePackage,
  touchPackage,
} from "../core/packageFactory";
import { applyInstallerRecommendations } from "../core/applyInstallerRecommendations";
import { analyzePackage, type InstallerAnalysisReport } from "../core/installerAnalysis";
import { previewInstallerImport } from "../core/importInstallerPreview";
import { autoConfigurePackage } from "../core/autoPackage";
import type { AutoPackageResult } from "../core/autoPackage";
import { applyExeImport, applyMsiImport, isReadyToBuild } from "../core/msiImport";
import {
  generateDetectionIntuneScript,
  generatePhaseScript,
} from "../core/codeGenerator";
import {
  getBuildChecklist,
  canBuildPackage,
  getBuildBlockers,
} from "../core/buildChecklist";
import { createSamplePackage } from "../core/samplePackage";
import { validatePackage, type ValidationIssue } from "../core/validation";
import type { NavPage } from "../navigation";
import type { PackageAction } from "../types/actions";
import type { DetectionRule } from "../types/detection";
import {
  createDefaultIntuneGraphSettings,
  type AppSettings,
  type PackageMode,
  type PsadtStudioPackage,
} from "../types/package";
import {
  buildPackageDocumentation,
  buildReadmeMd,
  buildSccmDetectionPs1,
  buildCompanyPortalDescriptionMd,
  buildPackageDossierHtml,
  buildIntuneTxt,
  buildDeploymentExport,
} from "../core/deploymentExport";
import {
  applySilentVerificationToPackage,
  verifySilentSwitchForExe,
} from "../core/silentSwitch/verificationEngine";
import { PACKAGE_JSON_FILENAME } from "../types/package";
import { prepareBuildArtifacts } from "../core/buildPackage";

/**
 * Validate the generated script with the real PowerShell parser before export.
 * Throws (blocking the export/build) if the parser reports syntax errors.
 */
async function assertPowerShellSyntax(
  script: string,
  log: (level: "info" | "warn" | "error" | "success", msg: string) => void,
): Promise<void> {
  try {
    const result = await validatePowerShellScript(script);
    if (!result.parserAvailable) {
      log("warn", "PowerShell-parser kunde inte köras – endast JS-validering användes.");
      return;
    }
    if (!result.ok) {
      const detail = result.errors
        .map((e) => (e.line ? `Rad ${e.line}: ${e.message}` : e.message))
        .join("\n");
      throw new Error(
        `PowerShell syntax validation failed. Export stopped:\n${detail}`,
      );
    }
    log("success", "PowerShell-syntax validerad utan fel.");
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("PowerShell-syntax")) {
      throw err;
    }
    // Parser invocation itself failed (e.g. PowerShell missing) — do not block.
    log("warn", `PowerShell-parser kunde inte köras: ${String(err)}`);
  }
}
import { createEmptyPsadtBranding } from "../types/settings";
import {
  buildIntuneWin,
  cancelBuild,
  deletePackageFolder,
  exportPackage,
  loadPackageLibrary,
  readExeMetadata,
  readMsiMetadata,
  readTextFile,
  removePackageLibraryEntry,
  resetBuildCancel,
  runBuildPipeline,
  savePackageLibraryEntry,
  validatePowerShellScript,
  writeTextFile,
  type PackageLibraryEntry,
  type PowerShellRunResult,
} from "../services/tauriClient";
import type { ForgeSection, DetailTab } from "../navigation";
import { createBuildHistoryEntry } from "../types/buildHistory";
import {
  generateReleaseNote,
  renderPackageChangelogMarkdown,
  PACKAGE_CHANGELOG_FILENAME,
} from "../core/releaseNotes";
import type { IntuneWinBuildResult } from "../services/tauriClient";
import {
  registryDetectionKey,
  clientLogPath,
} from "../types/registryTracking";

import {
  DEPLOYMENT_INSTALL_CMD,
  DEPLOYMENT_UNINSTALL_CMD,
} from "../core/deployConstants";

const INTUNE_INSTALL_CMD = DEPLOYMENT_INSTALL_CMD;
const INTUNE_UNINSTALL_CMD = DEPLOYMENT_UNINSTALL_CMD;
import { detectionTypeLabel as detectionLabelFromRules, detectionStatusLabel } from "../core/detectionLabel";
import { logButtonClick, showToast } from "../utils/toast";
import {
  createInitialBuildProgress,
  type BuildProgressState,
} from "../types/buildProgress";
import { createInitialBuildSteps } from "../core/buildSteps";
import { useBuildEventListener } from "../hooks/useBuildEventListener";
import {
  nextWizardStep,
  prevWizardStep,
  type WizardStep,
} from "../wizard/steps";

interface LogEntry {
  id: string;
  timestamp: string;
  level: "info" | "warn" | "error" | "success";
  message: string;
}

export type HomeView = "dashboard" | "wizard";

interface AppContextValue {
  section: ForgeSection;
  setSection: (section: ForgeSection) => void;
  helpArticleId: string | null;
  openHelp: (articleId?: string) => void;
  view: "section" | "detail";
  detailTab: DetailTab;
  setDetailTab: (tab: DetailTab) => void;
  openPackageDetail: (entry: PackageLibraryEntry) => Promise<void>;
  openCurrentPackageDetail: () => void;
  closeDetail: () => void;
  startNewPackage: () => void;
  deletePackageEntry: (entry: PackageLibraryEntry, alsoDisk: boolean) => Promise<void>;
  buildIntuneWinForCurrent: () => Promise<void>;
  intuneResult: IntuneWinBuildResult | null;
  intuneBuilding: boolean;
  clearIntuneResult: () => void;
  scanRepositoryRoot: (root: string) => Promise<import("../services/tauriClient").RepositoryScanResult>;
  homeView: HomeView;
  setHomeView: (view: HomeView) => void;
  library: PackageLibraryEntry[];
  refreshLibrary: () => Promise<void>;
  loadLibraryEntry: (entry: PackageLibraryEntry) => Promise<PsadtStudioPackage | null>;
  wizardStep: WizardStep;
  setWizardStep: (step: WizardStep) => void;
  goNext: () => void;
  goBack: () => void;
  advancedMode: boolean;
  setAdvancedMode: (v: boolean) => void;
  packagingMode: boolean;
  setPackagingMode: (v: boolean) => void;
  page: NavPage;
  setPage: (page: NavPage) => void;
  pkg: PsadtStudioPackage;
  settings: AppSettings;
  logs: LogEntry[];
  validationIssues: ValidationIssue[];
  buildChecklist: ReturnType<typeof getBuildChecklist>;
  canBuild: boolean;
  buildBlockers: string[];
  readyStatus: ReturnType<typeof isReadyToBuild>;
  buildProgress: BuildProgressState;
  isBuilding: boolean;
  runBuild: () => Promise<void>;
  cancelBuildFlow: () => Promise<void>;
  closeBuildModal: () => void;
  pendingScript: string | null;
  setPendingScript: (script: string | null) => void;
  lastExportPath: string | null;
  importMsiFromPath: (path: string, options?: { skipVersionCheck?: boolean }) => Promise<void>;
  importExeFromPath: (path: string, options?: { skipVersionCheck?: boolean }) => Promise<void>;
  startPackageMode: (mode: PackageMode) => void;
  loadSamplePackage: () => void;
  newPackage: () => void;
  openPackage: () => Promise<void>;
  savePackage: () => Promise<void>;
  updatePackage: (updater: (pkg: PsadtStudioPackage) => PsadtStudioPackage) => void;
  updateSettings: (updater: (s: AppSettings) => AppSettings) => void;
  appendLog: (level: LogEntry["level"], message: string) => void;
  recordPowerShellResult: (label: string, result: PowerShellRunResult) => void;
  exportPsadtPackage: (confirmed: boolean) => Promise<import("../services/tauriClient").ExportPackageResult | void>;
  openFinishedPackage: () => Promise<void>;
  getInstallScript: () => string;
  getUninstallScript: () => string;
  getDetectionScript: () => string;
  getInvokeScriptPreview: () => Promise<string>;
  applyRecommendations: () => void;
  analyzeInstaller: {
    visible: boolean;
    loading: boolean;
    error: string | null;
    pkg: PsadtStudioPackage | null;
    report: InstallerAnalysisReport | null;
    fileName: string | null;
    pickFile: () => Promise<void>;
  };
  startAnalyzeInstaller: () => void;
  closeAnalyzeInstaller: () => void;
  commitAnalyzeInstaller: (withRecommendations: boolean) => void;
  autoPackage: {
    visible: boolean;
    loading: boolean;
    error: string | null;
    fileName: string | null;
    result: AutoPackageResult | null;
  };
  startAutoPackage: () => Promise<void>;
  closeAutoPackage: () => void;
  commitAutoPackage: (build: boolean) => void;
  openPortalIconFix: (entry: PackageLibraryEntry) => Promise<void>;
  openPackageProject: (entry: PackageLibraryEntry) => Promise<void>;
  startNewVersion: (entry: PackageLibraryEntry) => Promise<void>;
  /** Snapshot of the package before a new-version installer was imported, for diffing. */
  previousVersionSnapshot: PsadtStudioPackage | null;
  clearPreviousVersionSnapshot: () => void;
  portalIconFixPending: boolean;
  clearPortalIconFixPending: () => void;
  syncPortalIconToLibrary: () => Promise<void>;
  versionUpdatePrompt: VersionUpdatePrompt | null;
  confirmVersionUpdate: () => Promise<void>;
  dismissVersionUpdate: () => void;
  preflightOpen: boolean;
  openPreflight: () => void;
  closePreflight: () => void;
}

const defaultSettings: AppSettings = {
  recentPackages: [],
  defaultOutputFolder: "",
  psadtModulePath: "",
  intuneWinAppUtilPath: "",
  confirmBeforePowerShell: true,
  companyName: "Ramklo",
  psadtBranding: createEmptyPsadtBranding(),
  intuneGraph: createDefaultIntuneGraphSettings(),
  repositoryRoot: "",
};

const SETTINGS_KEY = "deploycenter-settings";
const LEGACY_PACKAGE_FORGE_SETTINGS = "packageforge-settings";
const LEGACY_SETTINGS_KEY = "psadt-studio-settings";

export interface VersionUpdatePrompt {
  applicationName: string;
  existingVersion: string;
  newVersion: string;
  entry: PackageLibraryEntry;
  installerPath: string;
  installerKind: "msi" | "exe";
}

const AppContext = createContext<AppContextValue | null>(null);

function loadSettings(): AppSettings {
  try {
    const raw =
      localStorage.getItem(SETTINGS_KEY) ??
      localStorage.getItem(LEGACY_PACKAGE_FORGE_SETTINGS) ??
      localStorage.getItem(LEGACY_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppSettings>;
      return {
        ...defaultSettings,
        ...parsed,
        psadtBranding: {
          ...defaultSettings.psadtBranding,
          ...parsed.psadtBranding,
        },
        intuneGraph: {
          ...defaultSettings.intuneGraph,
          ...parsed.intuneGraph,
        },
      };
    }
  } catch {
    /* ignore */
  }
  return defaultSettings;
}

function persistSettings(settings: AppSettings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export function AppProvider({ children }: { children: ReactNode }) {
  const { config: machineConfig } = useSetup();
  const [settings, setSettings] = useState<AppSettings>(loadSettings);

  // Bridge machine-wide setup (config.json) into the settings used at build
  // time, so values entered in the first-run wizard / Settings are applied to
  // packaging without re-entering them.
  useEffect(() => {
    setSettings((s) => {
      const next = { ...s };
      let changed = false;
      if (machineConfig.intuneWinAppUtilPath && machineConfig.intuneWinAppUtilPath !== s.intuneWinAppUtilPath) {
        next.intuneWinAppUtilPath = machineConfig.intuneWinAppUtilPath;
        changed = true;
      }
      if (machineConfig.companyName && machineConfig.companyName !== s.companyName) {
        next.companyName = machineConfig.companyName;
        changed = true;
      }
      if (machineConfig.defaultOutputPath && machineConfig.defaultOutputPath !== s.defaultOutputFolder) {
        next.defaultOutputFolder = machineConfig.defaultOutputPath;
        changed = true;
      }
      if (machineConfig.defaultRepositoryPath && machineConfig.defaultRepositoryPath !== s.repositoryRoot) {
        next.repositoryRoot = machineConfig.defaultRepositoryPath;
        changed = true;
      }
      if (!changed) return s;
      persistSettings(next);
      return next;
    });
  }, [machineConfig]);
  const [pkg, setPkg] = useState<PsadtStudioPackage>(() => {
    const p = createEmptyPackage();
    if (loadSettings().defaultOutputFolder) {
      p.metadata.outputFolder = loadSettings().defaultOutputFolder;
    }
    return p;
  });
  const [homeView, setHomeView] = useState<HomeView>("dashboard");
  const [section, setSection] = useState<ForgeSection>("dashboard");
  const [helpArticleId, setHelpArticleId] = useState<string | null>(null);
  const [view, setView] = useState<"section" | "detail">("section");
  const [detailTab, setDetailTab] = useState<DetailTab>("overview");
  const [library, setLibrary] = useState<PackageLibraryEntry[]>([]);
  const [wizardStep, setWizardStep] = useState<WizardStep>("import");
  const [advancedMode, setAdvancedMode] = useState(false);
  const [packagingMode, setPackagingMode] = useState(false);
  const [page, setPage] = useState<NavPage>("overview");
  const [lastExportPath, setLastExportPath] = useState<string | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([
    {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      level: "info",
      message: "PSADT Studio — dra in en MSI för att börja.",
    },
  ]);
  const [pendingScript, setPendingScript] = useState<string | null>(null);
  const [buildProgress, setBuildProgress] = useState<BuildProgressState>(
    createInitialBuildProgress,
  );
  const [analyzeInstallerState, setAnalyzeInstallerState] = useState<{
    visible: boolean;
    loading: boolean;
    error: string | null;
    pkg: PsadtStudioPackage | null;
    report: InstallerAnalysisReport | null;
    fileName: string | null;
    sourcePath: string | null;
  }>({
    visible: false,
    loading: false,
    error: null,
    pkg: null,
    report: null,
    fileName: null,
    sourcePath: null,
  });
  const [autoPackageState, setAutoPackageState] = useState<{
    visible: boolean;
    loading: boolean;
    error: string | null;
    fileName: string | null;
    result: AutoPackageResult | null;
  }>({
    visible: false,
    loading: false,
    error: null,
    fileName: null,
    result: null,
  });
  const [pendingAutoBuild, setPendingAutoBuild] = useState(false);
  const [portalIconFixPending, setPortalIconFixPending] = useState(false);
  const [intuneResult, setIntuneResult] = useState<IntuneWinBuildResult | null>(null);
  const [intuneBuilding, setIntuneBuilding] = useState(false);
  const [versionUpdatePrompt, setVersionUpdatePrompt] = useState<VersionUpdatePrompt | null>(null);
  const [previousVersionSnapshot, setPreviousVersionSnapshot] =
    useState<PsadtStudioPackage | null>(null);
  const [preflightOpen, setPreflightOpen] = useState(false);

  useBuildEventListener(setBuildProgress);

  const appendLog = useCallback((level: LogEntry["level"], message: string) => {
    setLogs((prev) => [
      { id: crypto.randomUUID(), timestamp: new Date().toISOString(), level, message },
      ...prev,
    ]);
  }, []);

  const updatePackage = useCallback(
    (updater: (p: PsadtStudioPackage) => PsadtStudioPackage) => {
      setPkg((current) => touchPackage(updater(current)));
    },
    [],
  );

  const refreshLibrary = useCallback(async () => {
    try {
      const lib = await loadPackageLibrary();
      setLibrary(lib.packages);
    } catch {
      setLibrary([]);
    }
  }, []);

  const saveLibraryFromPackage = useCallback(
    async (deploymentPath: string, status: string, durationMs = 0) => {
      const entry: PackageLibraryEntry = {
        id: pkg.id,
        applicationName: pkg.metadata.applicationName,
        publisher: pkg.metadata.publisher,
        currentVersion: pkg.metadata.version,
        previousVersions: [],
        productCode: pkg.msiMetadata?.productCode ?? "",
        upgradeCode: pkg.msiMetadata?.upgradeCode ?? "",
        sourceInstallerPath: pkg.sourceFiles[0]?.path ?? "",
        outputPath: deploymentPath,
        lastBuildDate: new Date().toISOString().slice(0, 10),
        lastBuildStatus: status,
        detectionMethod: detectionLabelFromRules(pkg),
        detectionStatus: detectionStatusLabel(pkg),
        iconPath: pkg.portalIcon.path,
        description: pkg.metadata.description,
        packageProjectPath: pkg.projectPath ?? "",
        repositoryTag: pkg.repositoryTag ?? "",
        installerType: pkg.packageMode,
        intuneWinPath: pkg.intuneWinPath ?? "",
        lastBuildDurationMs: durationMs,
      };
      const lib = await savePackageLibraryEntry(entry);
      setLibrary(lib.packages);
    },
    [pkg],
  );

  const loadLibraryEntry = useCallback(
    async (entry: PackageLibraryEntry): Promise<PsadtStudioPackage | null> => {
      if (entry.packageProjectPath) {
        try {
          const content = await readTextFile(entry.packageProjectPath);
          const loaded = deserializePackage(content);
          loaded.projectPath = entry.packageProjectPath;
          setPkg(loaded);
          appendLog("success", `Opened ${entry.applicationName} from library.`);
          return loaded;
        } catch {
          /* fall through */
        }
      }
      let result: PsadtStudioPackage | null = null;
      setPkg((p) => {
        const next = touchPackage({
          ...p,
          id: entry.id,
          metadata: {
            ...p.metadata,
            applicationName: entry.applicationName,
            version: entry.currentVersion,
            publisher: entry.publisher,
            description: entry.description,
            outputFolder:
              entry.outputPath.replace(/[/\\][^/\\]+$/, "") || p.metadata.outputFolder,
          },
          portalIcon: entry.iconPath?.trim()
            ? {
                path: entry.iconPath,
                fileName: "PortalIcon.png",
                suggestedFromSource: "Bibliotek",
              }
            : p.portalIcon,
          lastExportPath: entry.outputPath,
        });
        result = next;
        return next;
      });
      appendLog("info", `Laddade metadata för ${entry.applicationName}.`);
      return result;
    },
    [appendLog],
  );

  const updateSettings = useCallback((updater: (s: AppSettings) => AppSettings) => {
    setSettings((current) => {
      const next = updater(current);
      persistSettings(next);
      return next;
    });
  }, []);

  const openPackageDetail = useCallback(
    async (entry: PackageLibraryEntry) => {
      await loadLibraryEntry(entry);
      setDetailTab("overview");
      setView("detail");
    },
    [loadLibraryEntry],
  );

  const openCurrentPackageDetail = useCallback(() => {
    setDetailTab("overview");
    setView("detail");
  }, []);

  const closeDetail = useCallback(() => {
    setView("section");
  }, []);

  const startNewPackage = useCallback(() => {
    const fresh = createEmptyPackage();
    if (settings.defaultOutputFolder)
      fresh.metadata.outputFolder = settings.defaultOutputFolder;
    if (settings.psadtModulePath)
      fresh.buildSettings.psadtModulePath = settings.psadtModulePath;
    setPkg(fresh);
    setWizardStep("start");
    setView("section");
    setSection("new");
    setHomeView("wizard");
  }, [settings]);

  const deletePackageEntry = useCallback(
    async (entry: PackageLibraryEntry, alsoDisk: boolean) => {
      try {
        if (alsoDisk && entry.outputPath?.trim()) {
          await deletePackageFolder(entry.outputPath);
          appendLog("success", `Package folder deleted: ${entry.outputPath}`);
        }
        const lib = await removePackageLibraryEntry(entry.id);
        setLibrary(lib.packages);
        appendLog("info", `Package removed from library: ${entry.applicationName}`);
        showToast(
          alsoDisk
            ? "Package removed from library and disk."
            : "Package removed from library only.",
          "success",
        );
      } catch (err) {
        appendLog("error", String(err));
        showToast(String(err), "error");
      }
    },
    [appendLog],
  );

  const scanRepositoryRoot = useCallback(async (root: string) => {
    const { scanRepository } = await import("../services/tauriClient");
    return scanRepository(root);
  }, []);

  const validationIssues = useMemo(
    () =>
      validatePackage(pkg, {
        psadtModulePath: settings.psadtModulePath || pkg.buildSettings.psadtModulePath,
        intuneWinAppUtilPath:
          settings.intuneWinAppUtilPath || pkg.buildSettings.intuneWinAppUtilPath,
      }),
    [pkg, settings],
  );

  const buildChecklist = useMemo(() => getBuildChecklist(pkg, settings), [pkg, settings]);
  const canBuild = useMemo(() => canBuildPackage(buildChecklist), [buildChecklist]);
  const buildBlockers = useMemo(() => getBuildBlockers(buildChecklist), [buildChecklist]);
  const readyStatus = useMemo(() => isReadyToBuild(pkg), [pkg]);

  const getInstallScript = useCallback(
    () => generatePhaseScript("install", pkg.installActions),
    [pkg.installActions],
  );
  const getUninstallScript = useCallback(
    () => generatePhaseScript("uninstall", pkg.uninstallActions),
    [pkg.uninstallActions],
  );
  const getDetectionScript = useCallback(
    () => generateDetectionIntuneScript(pkg.detectionRules),
    [pkg.detectionRules],
  );

  const getInvokeScriptPreview = useCallback(async () => {
    const artifacts = await prepareBuildArtifacts(pkg, settings);
    return artifacts.invokeAppDeployScript;
  }, [pkg, settings]);

  const runAnalyzePick = useCallback(async () => {
    const selected = await open({
      multiple: false,
      filters: [
        {
          name: "Installation",
          extensions: ["msi", "msp", "exe"],
        },
      ],
    });
    if (!selected || typeof selected !== "string") {
      setAnalyzeInstallerState((s) =>
        s.pkg ? { ...s, loading: false } : { ...s, visible: false, loading: false },
      );
      return;
    }
    setAnalyzeInstallerState((s) => ({
      ...s,
      visible: true,
      loading: true,
      error: null,
    }));
    try {
      const preview = await previewInstallerImport(
        selected,
        settings.companyName || "Ramklo",
      );
      setAnalyzeInstallerState({
        visible: true,
        loading: false,
        error: null,
        pkg: preview.pkg,
        report: preview.report,
        fileName: preview.fileName,
        sourcePath: preview.sourcePath,
      });
      appendLog(
        "success",
        `Analyze installer: ${preview.pkg.metadata.applicationName || preview.fileName} (${preview.report.installerType})`,
      );
    } catch (err) {
      const message = String(err);
      setAnalyzeInstallerState((s) => ({
        ...s,
        visible: true,
        loading: false,
        error: message,
        pkg: null,
        report: null,
        fileName: selected.split(/[/\\]/).pop() ?? selected,
        sourcePath: selected,
      }));
      appendLog("error", message);
    }
  }, [settings.companyName, appendLog]);

  const startAnalyzeInstaller = useCallback(() => {
    logButtonClick("Analyze installer");
    setAnalyzeInstallerState({
      visible: true,
      loading: true,
      error: null,
      pkg: null,
      report: null,
      fileName: null,
      sourcePath: null,
    });
    void runAnalyzePick();
  }, [runAnalyzePick]);

  const closeAnalyzeInstaller = useCallback(() => {
    setAnalyzeInstallerState({
      visible: false,
      loading: false,
      error: null,
      pkg: null,
      report: null,
      fileName: null,
      sourcePath: null,
    });
  }, []);

  const commitAnalyzeInstaller = useCallback(
    (withRecommendations: boolean) => {
      const { pkg: analyzed, report } = analyzeInstallerState;
      if (!analyzed) {
        showToast("Ingen analys att spara. Välj en fil först.", "warn");
        return;
      }
      let next = analyzed;
      if (withRecommendations && report) {
        next = applyInstallerRecommendations(
          analyzed,
          report,
          settings.companyName || "Ramklo",
        );
      }
      if (settings.defaultOutputFolder) {
        next = {
          ...next,
          metadata: {
            ...next.metadata,
            outputFolder: settings.defaultOutputFolder,
          },
        };
      }
      if (settings.psadtModulePath) {
        next = {
          ...next,
          buildSettings: {
            ...next.buildSettings,
            psadtModulePath: settings.psadtModulePath,
          },
        };
      }
      setPkg(touchPackage(next));
      setHomeView("wizard");
      setWizardStep("import");
      closeAnalyzeInstaller();
      showToast(
        withRecommendations
          ? "Package created with recommendations. Review the import step and continue."
          : "Package created from analysis. Review the import step and continue.",
        "success",
      );
    },
    [analyzeInstallerState, settings, closeAnalyzeInstaller],
  );

  const closeAutoPackage = useCallback(() => {
    setAutoPackageState({
      visible: false,
      loading: false,
      error: null,
      fileName: null,
      result: null,
    });
  }, []);

  const startAutoPackage = useCallback(async () => {
    logButtonClick("Auto-Package (autonomous)");
    setAutoPackageState({
      visible: true,
      loading: true,
      error: null,
      fileName: null,
      result: null,
    });
    const selected = await open({
      multiple: false,
      filters: [{ name: "Installation", extensions: ["msi", "msp", "exe"] }],
    });
    if (!selected || typeof selected !== "string") {
      setAutoPackageState((s) => ({ ...s, visible: false, loading: false }));
      return;
    }
    try {
      const preview = await previewInstallerImport(selected, settings.companyName || "Ramklo");
      const result = autoConfigurePackage(preview.pkg, preview.report, {
        companyName: settings.companyName || "Ramklo",
        defaultOutputFolder: settings.defaultOutputFolder,
        psadtModulePath: settings.psadtModulePath,
      });
      setAutoPackageState({
        visible: true,
        loading: false,
        error: null,
        fileName: preview.fileName,
        result,
      });
      appendLog(
        "success",
        `Auto-Package configured ${result.pkg.metadata.applicationName || preview.fileName} — Ready Score ${result.score.score}/100.`,
      );
    } catch (err) {
      const message = String(err);
      setAutoPackageState({
        visible: true,
        loading: false,
        error: message,
        fileName: selected.split(/[/\\]/).pop() ?? selected,
        result: null,
      });
      appendLog("error", message);
    }
  }, [settings, appendLog]);

  const commitAutoPackage = useCallback(
    (build: boolean) => {
      const result = autoPackageState.result;
      if (!result) {
        showToast("No auto-configured package to use.", "warn");
        return;
      }
      setPkg(touchPackage(result.pkg));
      closeAutoPackage();
      setView("detail");
      setDetailTab("overview");
      if (build) {
        setPendingAutoBuild(true);
        showToast("Configuring and building package…", "info");
      } else {
        showToast("Package configured. Review and build when ready.", "success");
      }
    },
    [autoPackageState.result, closeAutoPackage],
  );

  const syncPortalIconToLibrary = useCallback(async () => {
    const iconPath = pkg.portalIcon.path?.trim();
    if (!iconPath) return;
    const entry = library.find((e) => e.id === pkg.id);
    if (!entry) return;
    try {
      const lib = await savePackageLibraryEntry({ ...entry, iconPath });
      setLibrary(lib.packages);
      appendLog("success", "Portalikon sparad i biblioteket.");
    } catch (err) {
      appendLog("warn", `Kunde inte uppdatera bibliotek: ${String(err)}`);
    }
  }, [pkg.id, pkg.portalIcon.path, library, appendLog]);

  const applyRecommendations = useCallback(() => {
    if (!pkg.sourceFiles.length) {
      showToast("Importera en MSI eller EXE först.", "warn");
      return;
    }
    const report = analyzePackage(pkg, settings.companyName);
    updatePackage((p) => applyInstallerRecommendations(p, report, settings.companyName));
    appendLog(
      "success",
      `Recommendations applied (${report.installerType}, ${report.confidence}).`,
    );
    showToast(
      `Recommendations applied: ${report.installerType}, registry detection, install/uninstall.`,
      "success",
    );
  }, [pkg, settings, updatePackage, appendLog]);

  const openFinishedPackage = useCallback(async () => {
    logButtonClick("Open output folder");
    const path = lastExportPath ?? pkg.lastExportPath;
    if (!path?.trim()) {
      showToast("Output folder does not exist yet. Build the package first.", "error");
      return;
    }
    const { openPathSafely } = await import("../utils/safeOpen");
    const opened = await openPathSafely(path, "folder", "Open Output Folder");
    if (opened) {
      showToast("Output folder opened in Explorer.", "success");
    }
  }, [lastExportPath, pkg.lastExportPath]);

  const goNext = useCallback(() => {
    const next = nextWizardStep(wizardStep);
    if (next) setWizardStep(next);
  }, [wizardStep]);

  const goBack = useCallback(() => {
    const prev = prevWizardStep(wizardStep);
    if (prev) setWizardStep(prev);
  }, [wizardStep]);

  const startPackageMode = useCallback((mode: PackageMode) => {
    if (mode === "advanced") {
      setAdvancedMode(true);
      appendLog("info", "Advanced mode enabled.");
      return;
    }
    const fresh = createEmptyPackage();
    fresh.packageMode = mode;
    if (settings.defaultOutputFolder) {
      fresh.metadata.outputFolder = settings.defaultOutputFolder;
    }
    if (settings.psadtModulePath) {
      fresh.buildSettings.psadtModulePath = settings.psadtModulePath;
    }
    setPkg(fresh);
    setHomeView("wizard");
    setWizardStep("import");
    appendLog("info", `New package: ${mode}`);
  }, [appendLog, settings]);

  const newPackage = useCallback(() => {
    const fresh = createEmptyPackage();
    if (settings.defaultOutputFolder) fresh.metadata.outputFolder = settings.defaultOutputFolder;
    setPkg(fresh);
    setHomeView("dashboard");
    setWizardStep("import");
    setAdvancedMode(false);
    appendLog("info", "New package.");
  }, [appendLog, settings]);

  const importMsiFromPath = useCallback(
    async (path: string, options?: { skipVersionCheck?: boolean }) => {
      try {
        appendLog("info", `Reading MSI: ${path}`);
        const meta = await readMsiMetadata(path);
        if (!options?.skipVersionCheck) {
          const appName = (meta.productName || meta.fileName || "").trim();
          const publisher = (meta.manufacturer || "").trim();
          const match = library.find(
            (e) =>
              e.applicationName.trim().toLowerCase() === appName.toLowerCase() &&
              e.publisher.trim().toLowerCase() === publisher.toLowerCase() &&
              e.currentVersion.trim() &&
              e.currentVersion.trim() !== (meta.productVersion || "").trim(),
          );
          if (match) {
            setVersionUpdatePrompt({
              applicationName: appName,
              existingVersion: match.currentVersion,
              newVersion: meta.productVersion || "",
              entry: match,
              installerPath: path,
              installerKind: "msi",
            });
            return;
          }
        }
        setPkg((current) =>
          applyMsiImport(current, meta, settings.companyName || "Ramklo"),
        );
        setWizardStep("appInfo");
        appendLog(
          "success",
          `MSI analyzed: ${meta.productName || meta.fileName} v${meta.productVersion}`,
        );
      } catch (err) {
        appendLog("error", String(err));
        throw err;
      }
    },
    [appendLog, settings.companyName, library],
  );

  const importExeFromPath = useCallback(
    async (path: string, options?: { skipVersionCheck?: boolean }) => {
      const fileName = path.split(/[/\\]/).pop() ?? path;
      showToast("Verifying silent switch…", "info");
      try {
        let exeMeta = null;
        try {
          exeMeta = await readExeMetadata(path);
        } catch {
          /* metadata optional */
        }
        if (!options?.skipVersionCheck && exeMeta) {
          const appName = (exeMeta.productName || fileName.replace(/\.exe$/i, "")).trim();
          const publisher = (exeMeta.companyName || "").trim();
          const newVersion = (exeMeta.productVersion || "").trim();
          if (appName && publisher && newVersion) {
            const match = library.find(
              (e) =>
                e.applicationName.trim().toLowerCase() === appName.toLowerCase() &&
                e.publisher.trim().toLowerCase() === publisher.toLowerCase() &&
                e.currentVersion.trim() &&
                e.currentVersion.trim() !== newVersion,
            );
            if (match) {
              setVersionUpdatePrompt({
                applicationName: appName,
                existingVersion: match.currentVersion,
                newVersion,
                entry: match,
                installerPath: path,
                installerKind: "exe",
              });
              return;
            }
          }
        }
        let built!: PsadtStudioPackage;
        setPkg((current) => {
          let next = applyExeImport(current, path, fileName, settings.companyName || "Ramklo");
          if (exeMeta) {
            next = touchPackage({
              ...next,
              metadata: {
                ...next.metadata,
                applicationName: exeMeta.productName || fileName.replace(/\.exe$/i, ""),
                version: exeMeta.productVersion || "1.0.0",
                publisher: exeMeta.companyName || "",
                description: exeMeta.fileDescription || next.metadata.description,
              },
            });
          }
          built = next;
          return next;
        });
        const verification = await verifySilentSwitchForExe({
          filePath: path,
          fileName,
          productName: built.metadata.applicationName,
          publisher: built.metadata.publisher,
          originalFileName: exeMeta?.originalFileName ?? fileName,
          exeMetadata: exeMeta,
        });
        setPkg((p) => applySilentVerificationToPackage(p, verification));
        appendLog(
          "success",
          `EXE: ${verification.installerType} — ${verification.confidenceLabel} (${verification.suggestedSwitch || "no switch"})`,
        );
        showToast(
          verification.suggestedSwitch
            ? `Silent switch: ${verification.suggestedSwitch} (${verification.confidenceLabel})`
            : "Silent switch not verified — enter manually under Installer.",
          verification.verificationLevel === "Unverified" ? "warn" : "success",
        );
        setWizardStep("installation");
      } catch (err) {
        appendLog("error", String(err));
        throw err;
      }
    },
    [appendLog, settings.companyName, library],
  );

  const openPackageProject = useCallback(
    async (entry: PackageLibraryEntry) => {
      logButtonClick(`Open package — ${entry.applicationName}`);
      await loadLibraryEntry(entry);
      setHomeView("wizard");
      setWizardStep(entry.packageProjectPath ? "review" : "import");
      if (!entry.packageProjectPath && !entry.sourceInstallerPath) {
        showToast(
          "Project file missing. Re-import MSI/EXE on the import step.",
          "warn",
        );
      }
    },
    [loadLibraryEntry],
  );

  const startNewVersion = useCallback(
    async (entry: PackageLibraryEntry) => {
      logButtonClick(`Ny version — ${entry.applicationName}`);
      const loaded = await loadLibraryEntry(entry);
      const prevVersion = entry.currentVersion;
      const selected = await open({
        multiple: false,
        filters: [{ name: "Installation", extensions: ["msi", "msp", "exe"] }],
      });
      if (!selected || typeof selected !== "string") return;
      // Capture the loaded (previous) package so the user can diff against the
      // updated package after importing the new installer.
      if (loaded) setPreviousVersionSnapshot(loaded);
      const lower = selected.toLowerCase();
      try {
        if (lower.endsWith(".msi") || lower.endsWith(".msp")) {
          await importMsiFromPath(selected);
        } else {
          await importExeFromPath(selected);
        }
        showToast(
          `New installer imported. Update from ${prevVersion || "?"} — verify version in App Information.`,
          "success",
        );
        setHomeView("wizard");
        setWizardStep("appInfo");
      } catch (err) {
        showToast(String(err), "error");
      }
    },
    [loadLibraryEntry, importMsiFromPath, importExeFromPath],
  );

  const openPortalIconFix = useCallback(
    async (entry: PackageLibraryEntry) => {
      logButtonClick(`Fixa portalikon — ${entry.applicationName}`);
      await loadLibraryEntry(entry);
      setPortalIconFixPending(true);
      setHomeView("wizard");
      setWizardStep("portalIcon");
      showToast(
        `Portalikon för ${entry.applicationName}. Använd "Hitta ikon automatiskt" eller bläddra.`,
        "info",
      );
    },
    [loadLibraryEntry],
  );

  const loadSamplePackage = useCallback(() => {
    setPkg(createSamplePackage());
    setWizardStep("review");
    appendLog("info", "Sample package (7-Zip) loaded.");
  }, [appendLog]);

  const openPackage = useCallback(async () => {
    const selected = await open({
      multiple: false,
      filters: [{ name: "PSADT Studio Package", extensions: ["json"] }],
    });
    if (!selected || typeof selected !== "string") return;
    const content = await readTextFile(selected);
    const loaded = deserializePackage(content);
    loaded.projectPath = selected;
    loaded.isDirty = false;
    setPkg(loaded);
    setWizardStep(loaded.msiMetadata ? "review" : "appInfo");
    appendLog("success", `Opened: ${selected}`);
  }, [appendLog]);

  const savePackage = useCallback(async () => {
    let path = pkg.projectPath;
    if (!path) {
      const selected = await save({
        filters: [{ name: "PSADT Studio Package", extensions: ["json"] }],
        defaultPath: PACKAGE_JSON_FILENAME,
      });
      if (!selected) return;
      path = selected;
    }
    await writeTextFile(path, serializePackage({ ...pkg, isDirty: false }));
    setPkg({ ...pkg, projectPath: path, isDirty: false });
    appendLog("success", `Sparat: ${path}`);
  }, [pkg, appendLog]);

  const recordPowerShellResult = useCallback(
    (label: string, result: PowerShellRunResult) => {
      appendLog(
        result.exitCode === 0 ? "success" : "error",
        `${label} (exit ${result.exitCode})\n${result.stdout}\n${result.stderr}`.trim(),
      );
    },
    [appendLog],
  );

  const exportPsadtPackage = useCallback(
    async (confirmed: boolean) => {
      if (!confirmed) {
        setPendingScript(
          [
            "New-ADTTemplate + kopiera filer till Files\\ och Assets\\",
            `Output: ${pkg.metadata.outputFolder}`,
            `Deployment: ${pkg.buildSettings.deploymentFolderName}`,
          ].join("\n"),
        );
        return;
      }
      const deploymentName =
        pkg.buildSettings.deploymentFolderName ||
        `${pkg.metadata.applicationName || "App"}-Deployment`;
      try {
        appendLog("info", "Building PSADT v4 package...");
        showToast("Building PSADT v4 package…");
        const artifacts = await prepareBuildArtifacts(pkg, settings);
        await assertPowerShellSyntax(artifacts.invokeAppDeployScript, appendLog);
        const result = await exportPackage({
          packageJson: serializePackage(pkg),
          invokeAppDeployScript: artifacts.invokeAppDeployScript,
          configPsd1Content: artifacts.configPsd1Content,
          detectionScript: artifacts.detectionScript,
          outputFolder: pkg.metadata.outputFolder,
          deploymentName,
          sourceFilePaths: pkg.sourceFiles.map((f) => f.path).filter(Boolean),
          brandingAssets: artifacts.brandingAssets,
          portalIconPath: artifacts.portalIconPath,
          portalIconFileName: artifacts.portalIconFileName,
          clientLogPath: artifacts.clientLogPath,
          confirmed: true,
        });
        setLastExportPath(result.deploymentPath);
        setPkg((p) => ({ ...p, lastExportPath: result.deploymentPath, isDirty: false }));
        appendLog("success", result.log);
        return result;
      } catch (err) {
        const msg = String(err);
        appendLog("error", msg);
        throw new Error(msg);
      }
    },
    [pkg, settings, appendLog],
  );

  const closeBuildModal = useCallback(() => {
    setBuildProgress(createInitialBuildProgress());
  }, []);

  const cancelBuildFlow = useCallback(async () => {
    if (!window.confirm("Cancel the current build? Temporary files will be removed.")) {
      return;
    }
    await cancelBuild();
    setBuildProgress((prev) => ({
      ...prev,
      phase: "cancelled",
      currentMessage: "Build cancelled.",
    }));
    appendLog("warn", "Build cancelled by user.");
  }, [appendLog]);

  const runBuild = useCallback(async () => {
    if (!canBuild) {
      setBuildProgress({
        ...createInitialBuildProgress(),
        isOpen: true,
        phase: "error",
        error: {
          stepId: "validate_config",
          stepLabel: "Validate configuration",
          message: `Cannot build. Fix: ${buildBlockers.join(", ")}`,
          recommendation: "Complete all required fields in the checklist.",
        },
      });
      return;
    }

    await resetBuildCancel();

    const deploymentName =
      pkg.buildSettings.deploymentFolderName ||
      `${pkg.metadata.applicationName || "App"}-Deployment`;

    setBuildProgress({
      isOpen: true,
      phase: "running",
      percent: 0,
      currentMessage: "Starting build…",
      etaSeconds: 30,
      steps: createInitialBuildSteps(),
      logLines: [],
      result: null,
      error: null,
    });

    appendLog("info", "Build pipeline started.");

    try {
      showToast("Starting build…");
      const artifacts = await prepareBuildArtifacts(pkg, settings);
      await assertPowerShellSyntax(artifacts.invokeAppDeployScript, appendLog);
      const packageDocumentation = buildPackageDocumentation(pkg, settings);
      const readmeContent = buildReadmeMd(pkg, settings);
      const sccmDetectionScript = buildSccmDetectionPs1(pkg, settings);
      const companyPortalDescription = buildCompanyPortalDescriptionMd(pkg);
      const dossierHtml = buildPackageDossierHtml(pkg, settings);
      const intuneInfo = buildIntuneTxt(buildDeploymentExport(pkg, settings), pkg);
      const result = await runBuildPipeline({
        packageJson: serializePackage(pkg),
        invokeAppDeployScript: artifacts.invokeAppDeployScript,
        configPsd1Content: artifacts.configPsd1Content,
        detectionScript: artifacts.detectionScript,
        outputFolder: pkg.metadata.outputFolder,
        deploymentName,
        sourceFilePaths: pkg.sourceFiles.map((f) => f.path).filter(Boolean),
        brandingAssets: artifacts.brandingAssets,
        portalIconPath: artifacts.portalIconPath,
        portalIconFileName: artifacts.portalIconFileName,
        applicationName: pkg.metadata.applicationName,
        applicationVersion: pkg.metadata.version,
        detectionType: detectionLabelFromRules(pkg),
        clientLogPath: artifacts.clientLogPath,
        packageDocumentation,
        readmeContent,
        registryDetectionScript: artifacts.registryDetectionScript,
        sccmDetectionScript,
        companyPortalDescription,
        dossierHtml,
        intuneInfo,
        buildIntuneWin: false,
        intuneWinAppUtilPath: settings.intuneWinAppUtilPath || undefined,
      });
      setLastExportPath(result.deploymentPath);
      const releaseNote = generateReleaseNote(pkg, previousVersionSnapshot, false);
      setPkg((p) => ({
        ...p,
        lastExportPath: result.deploymentPath,
        isDirty: false,
        buildHistory: [
          ...p.buildHistory,
          createBuildHistoryEntry({
            version: p.metadata.version,
            status: "success",
            durationMs: result.buildTimeMs,
            outputFolder: result.deploymentPath,
            psadtVersion: result.psadtVersion,
          }),
        ],
        releaseNotes: [...(p.releaseNotes ?? []), releaseNote],
      }));
      setBuildProgress((prev) => ({
        ...prev,
        phase: "success",
        percent: 100,
        currentMessage: "Package built successfully.",
        result,
        error: null,
        steps: prev.steps.map((s) => ({
          ...s,
          status: s.status === "error" ? "error" : "done",
        })),
      }));
      appendLog("success", `Build klar: ${result.deploymentPath}`);
      try {
        await saveLibraryFromPackage(result.deploymentPath, "Ready", result.buildTimeMs);
        if (!pkg.projectPath) {
          const projPath = `${result.deploymentPath}\\SupportFiles\\deploycenter.json`;
          await writeTextFile(projPath, serializePackage({ ...pkg, isDirty: false }));
          setPkg((p) => ({ ...p, projectPath: projPath }));
        }
        // Write per-package changelog alongside the build output.
        try {
          const allNotes = [...(pkg.releaseNotes ?? []), releaseNote];
          const md = renderPackageChangelogMarkdown(pkg, allNotes);
          await writeTextFile(`${result.deploymentPath}\\${PACKAGE_CHANGELOG_FILENAME}`, md);
        } catch (mdErr) {
          appendLog("warn", `Package changelog: ${String(mdErr)}`);
        }
      } catch (libErr) {
        appendLog("warn", `Bibliotek: ${String(libErr)}`);
      }
    } catch (err) {
      const msg = String(err);
      const parts = msg.split("|");
      appendLog("error", msg);
      setPkg((p) => ({
        ...p,
        buildHistory: [
          ...p.buildHistory,
          createBuildHistoryEntry({
            version: p.metadata.version,
            status: "failed",
            outputFolder: p.metadata.outputFolder,
            errors: [parts[0] ?? msg],
          }),
        ],
      }));
      setBuildProgress((prev) => ({
        ...prev,
        isOpen: true,
        phase: msg.toLowerCase().includes("cancelled") ? "cancelled" : "error",
        error: prev.error ?? {
          stepId: "unknown",
          stepLabel: "Build",
          message: parts[0] ?? msg,
          recommendation:
            parts.slice(1).join("|") || "Check the log and try again.",
        },
      }));
    }
  }, [
    canBuild,
    buildBlockers,
    pkg,
    settings,
    appendLog,
    saveLibraryFromPackage,
    previousVersionSnapshot,
  ]);

  // Autonomous build: when commitAutoPackage requested a build, the package
  // state has updated by the time this effect runs, so canBuild is accurate.
  useEffect(() => {
    if (!pendingAutoBuild) return;
    setPendingAutoBuild(false);
    void runBuild();
  }, [pendingAutoBuild, runBuild]);

  const buildIntuneWinForCurrent = useCallback(async () => {
    const packageFolder = pkg.lastExportPath ?? lastExportPath;
    if (!packageFolder?.trim()) {
      showToast("Build the PSADT package first before creating a .intunewin.", "warn");
      return;
    }
    const utilPath = settings.intuneWinAppUtilPath?.trim();
    if (!utilPath) {
      showToast("IntuneWinAppUtil.exe is missing. Select the tool in Settings.", "warn");
      setSection("settings");
      setView("section");
      return;
    }
    const versionPart = pkg.metadata.version ? `_${pkg.metadata.version}` : "";
    const desiredName = `${pkg.metadata.applicationName || "App"}${versionPart}`.replace(
      /\s+/g,
      "_",
    );
    const company = pkg.registryTracking.companyName || settings.companyName;
    const appName = pkg.registryTracking.applicationName || pkg.metadata.applicationName;
    const registryKey = pkg.registryTracking.enabled
      ? registryDetectionKey(company, appName)
      : "";

    setIntuneBuilding(true);
    setIntuneResult(null);
    try {
      showToast("Building .intunewin…");
      appendLog("info", "Starting IntuneWin build (IntuneWinAppUtil.exe).");
      const result = await buildIntuneWin({
        utilPath,
        packageFolder,
        setupFile: "Invoke-AppDeployToolkit.exe",
        desiredName,
        applicationName: pkg.metadata.applicationName,
        version: pkg.metadata.version,
        publisher: pkg.metadata.publisher,
        installCommand: INTUNE_INSTALL_CMD,
        uninstallCommand: INTUNE_UNINSTALL_CMD,
        detectionRule: registryKey
          ? `Registry: ${registryKey}\\InstallStatus = Installed AND Version = ${pkg.metadata.version}`
          : detectionLabelFromRules(pkg),
        restartBehavior: pkg.metadata.restartBehavior,
        installBehavior: pkg.metadata.installBehavior,
        logPath: clientLogPath(company, appName),
        registryKey,
      });
      setIntuneResult(result);
      if (!result.success) {
        appendLog("error", `IntuneWin failed.\n${result.command}\n${result.log}`);
        showToast(result.error || "IntuneWin build failed.", "error");
        return;
      }
      appendLog("success", result.log);
      if (result.verification && result.verification.length > 0) {
        const failed = result.verification.filter((v) => !v.passed);
        if (result.verified) {
          appendLog("success", "IntuneWin package verified.");
          showToast("IntuneWin package verified.", "success");
        } else {
          appendLog(
            "warn",
            `IntuneWin verification: ${failed.map((f) => f.label).join(", ")} did not pass.`,
          );
          showToast("IntuneWin built — some verification checks failed.", "warn");
        }
      }
      setPkg((p) => ({
        ...p,
        intuneWinPath: result.intuneWinPath,
        buildHistory: [
          ...p.buildHistory,
          createBuildHistoryEntry({
            version: p.metadata.version,
            status: "success",
            durationMs: result.buildTimeMs,
            outputFolder: result.outputFolder,
            intuneWinPath: result.intuneWinPath,
          }),
        ],
      }));
      showToast("Intune package created successfully.", "success");
      try {
        await saveLibraryFromPackage(packageFolder, "Ready");
      } catch {
        /* library update best-effort */
      }
      // Persist intunewin path + history into packageforge.json when we have one.
      try {
        if (pkg.projectPath) {
          const updated = {
            ...pkg,
            intuneWinPath: result.intuneWinPath,
          };
          await writeTextFile(pkg.projectPath, serializePackage(updated));
        }
      } catch {
        /* best-effort */
      }
    } catch (err) {
      const msg = String(err);
      appendLog("error", msg);
      showToast(msg, "error");
      setIntuneResult({
        success: false,
        intuneWinPath: "",
        outputFolder: "",
        fileSize: 0,
        buildTimeMs: 0,
        command: "",
        log: msg,
        error: msg,
        exitCode: -1,
        infoFilePath: "",
        recommendation:
          "Verify the path to IntuneWinAppUtil.exe and that the package folder exists.",
      });
    } finally {
      setIntuneBuilding(false);
    }
  }, [pkg, lastExportPath, settings.intuneWinAppUtilPath, settings.companyName, appendLog, saveLibraryFromPackage]);

  const dismissVersionUpdate = useCallback(() => {
    setVersionUpdatePrompt(null);
  }, []);

  const confirmVersionUpdate = useCallback(async () => {
    if (!versionUpdatePrompt) return;
    const prompt = versionUpdatePrompt;
    setVersionUpdatePrompt(null);
    await loadLibraryEntry(prompt.entry);
    try {
      if (prompt.installerKind === "msi") {
        await importMsiFromPath(prompt.installerPath, { skipVersionCheck: true });
      } else {
        await importExeFromPath(prompt.installerPath, { skipVersionCheck: true });
      }
      showToast(`Package update created: v${prompt.newVersion}`, "success");
      setSection("new");
      setView("section");
    } catch (err) {
      showToast(String(err), "error");
    }
  }, [versionUpdatePrompt, loadLibraryEntry, importMsiFromPath, importExeFromPath]);

  const isBuilding = buildProgress.phase === "running";

  const openHelp = useCallback((articleId?: string) => {
    setHelpArticleId(articleId ?? null);
    setView("section");
    setSection("help");
  }, []);

  const value: AppContextValue = {
    section,
    setSection,
    helpArticleId,
    openHelp,
    view,
    detailTab,
    setDetailTab,
    openPackageDetail,
    openCurrentPackageDetail,
    closeDetail,
    startNewPackage,
    deletePackageEntry,
    buildIntuneWinForCurrent,
    intuneResult,
    intuneBuilding,
    clearIntuneResult: () => setIntuneResult(null),
    scanRepositoryRoot,
    homeView,
    setHomeView,
    library,
    refreshLibrary,
    loadLibraryEntry,
    wizardStep,
    setWizardStep,
    goNext,
    goBack,
    advancedMode,
    setAdvancedMode,
    packagingMode,
    setPackagingMode,
    page,
    setPage,
    pkg,
    settings,
    logs,
    validationIssues,
    buildChecklist,
    canBuild,
    buildBlockers,
    readyStatus,
    buildProgress,
    isBuilding,
    runBuild,
    cancelBuildFlow,
    closeBuildModal,
    pendingScript,
    setPendingScript,
    lastExportPath,
    importMsiFromPath,
    importExeFromPath,
    startPackageMode,
    loadSamplePackage,
    newPackage,
    openPackage,
    savePackage,
    updatePackage,
    updateSettings,
    appendLog,
    recordPowerShellResult,
    exportPsadtPackage,
    openFinishedPackage,
    getInstallScript,
    getUninstallScript,
    getDetectionScript,
    getInvokeScriptPreview,
    applyRecommendations,
    analyzeInstaller: {
      visible: analyzeInstallerState.visible,
      loading: analyzeInstallerState.loading,
      error: analyzeInstallerState.error,
      pkg: analyzeInstallerState.pkg,
      report: analyzeInstallerState.report,
      fileName: analyzeInstallerState.fileName,
      pickFile: runAnalyzePick,
    },
    startAnalyzeInstaller,
    closeAnalyzeInstaller,
    commitAnalyzeInstaller,
    autoPackage: {
      visible: autoPackageState.visible,
      loading: autoPackageState.loading,
      error: autoPackageState.error,
      fileName: autoPackageState.fileName,
      result: autoPackageState.result,
    },
    startAutoPackage,
    closeAutoPackage,
    commitAutoPackage,
    openPortalIconFix,
    openPackageProject,
    startNewVersion,
    previousVersionSnapshot,
    clearPreviousVersionSnapshot: () => setPreviousVersionSnapshot(null),
    portalIconFixPending,
    clearPortalIconFixPending: () => setPortalIconFixPending(false),
    syncPortalIconToLibrary,
    versionUpdatePrompt,
    confirmVersionUpdate,
    dismissVersionUpdate,
    preflightOpen,
    openPreflight: () => setPreflightOpen(true),
    closePreflight: () => setPreflightOpen(false),
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}

export type { PackageAction, DetectionRule };
