import type {
  PackagingAnalysis,
  PackagingChecklistItem,
  PackagingInput,
} from "../../types/packagingAnalysis";
import { buildPackagingReportMarkdown } from "./report";
import { generateAdvancedInvokeScript } from "./scriptGenerator";
import { generateDetectionScript } from "./detectionScript";

export interface PackagingExportResult {
  folder: string;
  files: string[];
}

/**
 * Write the generated packaging artifacts to a target folder:
 *  - Invoke-AppDeployToolkit.ps1
 *  - Detect-Application.ps1
 *  - Packaging-Report.md (report + Intune/SCCM instructions)
 */
export async function exportPackagingArtifacts(
  targetFolder: string,
  input: PackagingInput,
  analysis: PackagingAnalysis,
  checklist?: PackagingChecklistItem[],
): Promise<PackagingExportResult> {
  const { writeTextFile } = await import("../../services/tauriClient");
  const root = targetFolder.replace(/[\\/]+$/, "");
  const files: string[] = [];

  const script = generateAdvancedInvokeScript(input, analysis);
  const scriptPath = `${root}\\Invoke-AppDeployToolkit.ps1`;
  await writeTextFile(scriptPath, script);
  files.push(scriptPath);

  const detection = generateDetectionScript({
    appName: analysis.appName,
    installFolder:
      input.installFolderHint?.trim() || "$env:ProgramFiles\\" + (analysis.appName || "App"),
  });
  const detectionPath = `${root}\\Detect-Application.ps1`;
  await writeTextFile(detectionPath, detection);
  files.push(detectionPath);

  const report = buildPackagingReportMarkdown(input, analysis, checklist);
  const reportPath = `${root}\\Packaging-Report.md`;
  await writeTextFile(reportPath, report);
  files.push(reportPath);

  return { folder: root, files };
}
