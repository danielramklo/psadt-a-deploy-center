import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  loadAppConfig,
  saveAppConfig,
  checkPrerequisites,
  type AppConfig,
  type PrerequisiteReport,
} from "../services/tauriClient";

const EMPTY_CONFIG: AppConfig = {
  companyName: "",
  authorName: "",
  defaultRepositoryPath: "",
  defaultOutputPath: "",
  psadtVersionPreference: "4.1.8",
  intuneWinAppUtilPath: "",
  language: "English",
  defaultDetectionMode: "Registry Tracking + Exact Version",
  defaultLogRoot: "C:\\ProgramData\\Logs\\Software",
  defaultInstallBehavior: "System",
  defaultRestartBehavior: "Suppress",
  appearance: "system",
  accentMode: "windows",
  customAccent: "#28A9E0",
  accentOnTitleBar: true,
  compactMode: false,
  lastSeenVersion: "",
  updateChannel: "Stable",
  setupComplete: false,
};

/** Required fields for a complete first-run setup. */
export function configIsComplete(c: AppConfig): boolean {
  return (
    c.setupComplete &&
    c.companyName.trim().length > 0 &&
    c.defaultOutputPath.trim().length > 0
  );
}

interface SetupContextValue {
  config: AppConfig;
  configLoaded: boolean;
  setupComplete: boolean;
  showFirstRun: boolean;
  openFirstRun: () => void;
  dismissFirstRun: () => void;
  saveConfig: (next: AppConfig) => Promise<void>;
  prereqs: PrerequisiteReport | null;
  prereqLoading: boolean;
  refreshPrereqs: () => Promise<void>;
}

const SetupContext = createContext<SetupContextValue | null>(null);

export function SetupProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<AppConfig>(EMPTY_CONFIG);
  const [configLoaded, setConfigLoaded] = useState(false);
  const [showFirstRun, setShowFirstRun] = useState(false);
  const [prereqs, setPrereqs] = useState<PrerequisiteReport | null>(null);
  const [prereqLoading, setPrereqLoading] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const loaded = await loadAppConfig();
        if (!active) return;
        setConfig(loaded);
        if (!configIsComplete(loaded)) setShowFirstRun(true);
      } catch {
        if (active) setShowFirstRun(true);
      } finally {
        if (active) setConfigLoaded(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const saveConfig = useCallback(async (next: AppConfig) => {
    await saveAppConfig(next);
    setConfig(next);
    if (configIsComplete(next)) setShowFirstRun(false);
  }, []);

  const refreshPrereqs = useCallback(async () => {
    setPrereqLoading(true);
    try {
      const report = await checkPrerequisites(config.intuneWinAppUtilPath || "");
      setPrereqs(report);
    } finally {
      setPrereqLoading(false);
    }
  }, [config.intuneWinAppUtilPath]);

  const value = useMemo<SetupContextValue>(
    () => ({
      config,
      configLoaded,
      setupComplete: configIsComplete(config),
      showFirstRun,
      openFirstRun: () => setShowFirstRun(true),
      dismissFirstRun: () => setShowFirstRun(false),
      saveConfig,
      prereqs,
      prereqLoading,
      refreshPrereqs,
    }),
    [config, configLoaded, showFirstRun, saveConfig, prereqs, prereqLoading, refreshPrereqs],
  );

  return <SetupContext.Provider value={value}>{children}</SetupContext.Provider>;
}

export function useSetup(): SetupContextValue {
  const ctx = useContext(SetupContext);
  if (!ctx) throw new Error("useSetup must be used within SetupProvider");
  return ctx;
}
