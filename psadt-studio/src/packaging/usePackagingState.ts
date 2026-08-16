import { useCallback, useMemo, useState } from "react";
import type {
  InstallerType,
  PackageFile,
  PackagingInput,
} from "../types/packagingAnalysis";
import { analyzePackaging } from "../core/packaging/ruleEngine";
import { buildComplexChecklist, type ChecklistState } from "../core/packaging/checklist";

function emptyInput(): PackagingInput {
  return {
    appName: "",
    vendor: "",
    version: "",
    installerFileName: "",
    installerType: "unknown",
    documentationUrl: "",
    userInstructions: "",
    licenseFiles: [],
    additionalFiles: [],
    serverAddress: "",
    installFolderHint: "",
    companyName: "CompanyName",
    installContext: "auto",
    installScope: "auto",
    deploymentPlatform: "both",
    stageFilesLocally: true,
  };
}

export function inferInstallerType(fileName: string): InstallerType {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".msi") || lower.endsWith(".msp")) return "msi";
  if (lower.endsWith(".exe")) return "exe";
  if (lower.endsWith(".msix") || lower.endsWith(".appx")) return "msix";
  if (lower.endsWith(".ps1") || lower.endsWith(".cmd") || lower.endsWith(".bat")) return "script";
  return "unknown";
}

export function fileNameFromPath(path: string): string {
  return path.split(/[\\/]/).pop() ?? path;
}

export function usePackagingState() {
  const [input, setInput] = useState<PackagingInput>(emptyInput);
  const [analyzed, setAnalyzed] = useState(false);
  const [checklistState, setChecklistState] = useState<ChecklistState>({});

  const patch = useCallback((p: Partial<PackagingInput>) => {
    setInput((cur) => ({ ...cur, ...p }));
    setAnalyzed(false);
  }, []);

  const setInstaller = useCallback((path: string) => {
    const fileName = fileNameFromPath(path);
    setInput((cur) => ({
      ...cur,
      installerPath: path,
      installerFileName: fileName,
      installerType: inferInstallerType(fileName),
    }));
    setAnalyzed(false);
  }, []);

  const addFiles = useCallback(
    (kind: "license" | "additional", paths: string[]) => {
      const files: PackageFile[] = paths.map((p) => ({
        fileName: fileNameFromPath(p),
        relativePath: `Files\\${fileNameFromPath(p)}`,
        sourcePath: p,
        purpose: kind === "license" ? "license" : "config",
      }));
      setInput((cur) => ({
        ...cur,
        [kind === "license" ? "licenseFiles" : "additionalFiles"]: [
          ...(kind === "license" ? cur.licenseFiles ?? [] : cur.additionalFiles ?? []),
          ...files,
        ],
      }));
      setAnalyzed(false);
    },
    [],
  );

  const removeFile = useCallback((kind: "license" | "additional", index: number) => {
    setInput((cur) => {
      const key = kind === "license" ? "licenseFiles" : "additionalFiles";
      const list = [...(cur[key] ?? [])];
      list.splice(index, 1);
      return { ...cur, [key]: list };
    });
    setAnalyzed(false);
  }, []);

  const reset = useCallback(() => {
    setInput(emptyInput());
    setAnalyzed(false);
    setChecklistState({});
  }, []);

  const loadMonitorErpExample = useCallback(() => {
    setInput({
      appName: "Monitor ERP Windows Client",
      vendor: "Monitor ERP System AB",
      version: "",
      installerFileName: "Monitor Client Setup.exe",
      installerType: "exe",
      documentationUrl: "https://www.monitorerp.com",
      userInstructions:
        "Installeras med -q och parametrarna INSTALLATION_FOLDER, LICENSE_PATH och SERVER_ADDRESS.",
      licenseFiles: [
        {
          fileName: "MONITOR Certificate - Axel Larsson Maskinaffär AB.rsa",
          relativePath: "Files\\MONITOR Certificate - Axel Larsson Maskinaffär AB.rsa",
          purpose: "license",
        },
      ],
      additionalFiles: [],
      serverAddress: "almab-11.axel-larsson.se",
      installFolderHint: "$env:ProgramFiles\\Monitor ERP Client",
      companyName: "CompanyName",
      installContext: "system",
      installScope: "machine",
      deploymentPlatform: "both",
      stageFilesLocally: true,
    });
    setAnalyzed(false);
    setChecklistState({});
  }, []);

  const analysis = useMemo(() => analyzePackaging(input), [input]);
  const checklist = useMemo(
    () => buildComplexChecklist(input, analysis, checklistState),
    [input, analysis, checklistState],
  );

  return {
    input,
    analysis,
    checklist,
    analyzed,
    checklistState,
    setChecklistState,
    patch,
    setInstaller,
    addFiles,
    removeFile,
    reset,
    loadMonitorErpExample,
    markAnalyzed: () => setAnalyzed(true),
  };
}
