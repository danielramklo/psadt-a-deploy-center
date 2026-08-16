import {
  buildInvokeSession,
  generateInvokeAppDeployToolkit,
  patchConfigPsd1,
  loadDefaultInvokeTemplate,
  scriptContainsRegistryTracking,
} from "./invokeScriptGenerator";
import { generateIntuneDetectionScriptForPackage } from "./codeGenerator";
import { generateRegistryDetectionPs1 } from "./deploymentExport";
import { validateGeneratedScript } from "./validation/psadtValidation";
import { brandingAssetsForExport } from "../types/branding";
import { settingsBrandingToAssets } from "../types/settings";
import type { PsadtStudioPackage, AppSettings } from "../types/package";
import { clientLogPath } from "../types/registryTracking";
import { readTextFile } from "../services/tauriClient";

export interface BuildArtifacts {
  invokeAppDeployScript: string;
  configPsd1Content: string;
  detectionScript: string;
  registryDetectionScript: string;
  brandingAssets: ReturnType<typeof brandingAssetsForExport>;
  portalIconPath?: string;
  portalIconFileName?: string;
  clientLogPath: string;
}

const INVALID_MSI_FILEPATH_PATTERNS = [
  /-FilePath\s+\$\(\$adtSession\.DirFiles\)/i,
  /-FilePath\s+`?\$adtSession\.DirFiles\b/i,
  /-FilePath\s+\$\{adtSession\.DirFiles\}/i,
  /-FilePath\s+"\$\(\$adtSession\.DirFiles\)"/i,
  /-FilePath\s+'\$\(\$adtSession\.DirFiles\)'/i,
];

function assertNoBrokenMsiFilePath(script: string): void {
  if (!/Start-ADTMsiProcess/i.test(script)) return;
  for (const pattern of INVALID_MSI_FILEPATH_PATTERNS) {
    if (pattern.test(script)) {
      throw new Error(
        "Generated script contains invalid MSI FilePath. Start-ADTMsiProcess must point to an actual .msi file, not the Files folder.",
      );
    }
  }
}

export async function prepareBuildArtifacts(
  pkg: PsadtStudioPackage,
  settings: AppSettings,
): Promise<BuildArtifacts> {
  const templateContent = await loadDefaultInvokeTemplate();
  const company =
    pkg.registryTracking.companyName.trim() ||
    settings.companyName.trim() ||
    "Ramklo";
  const appName =
    pkg.registryTracking.applicationName.trim() ||
    pkg.metadata.applicationName.trim();

  const invokeAppDeployScript = generateInvokeAppDeployToolkit({
    templateContent,
    session: buildInvokeSession(pkg, company),
    installActions: pkg.installActions,
    uninstallActions: pkg.uninstallActions,
    repairActions: pkg.repairActions,
    registryTracking: {
      ...pkg.registryTracking,
      companyName: company,
      applicationName: appName,
      enabled: true,
    },
    customization: pkg.customization,
    publisher: pkg.metadata.publisher,
    productCode: pkg.msiMetadata?.productCode ?? "",
    deploymentOverrides: pkg.deploymentOverrides,
  });

  if (!scriptContainsRegistryTracking(invokeAppDeployScript)) {
    throw new Error(
      "Registry tracking is missing from Invoke-AppDeployToolkit.ps1. Enable Registry Tracking under Detection.",
    );
  }

  // Block export if the generated script contains PSADT errors or leaked
  // uncommented support text.
  const validation = validateGeneratedScript(invokeAppDeployScript, {
    expectSilent: pkg.metadata.installBehavior === "System",
  });
  if (!validation.valid) {
    const detail = validation.errors
      .map((e) => (e.line ? `Line ${e.line}: ${e.message}` : e.message))
      .join("\n");
    throw new Error(
      `The generated PSADT script contains errors and cannot be exported:\n${detail}`,
    );
  }
  assertNoBrokenMsiFilePath(invokeAppDeployScript);

  const configPath = await resolveConfigPath();
  const configRaw = await readTextFile(configPath);
  const configPsd1Content = patchConfigPsd1(
    configRaw,
    company,
    pkg.metadata.applicationName,
  );

  const portalFileName = pkg.portalIcon.fileName || "PortalIcon.png";

  return {
    invokeAppDeployScript,
    configPsd1Content,
    detectionScript: generateIntuneDetectionScriptForPackage(pkg, company),
    registryDetectionScript: generateRegistryDetectionPs1(
      company,
      appName,
      pkg.metadata.version,
      "exact",
    ),
    brandingAssets: brandingAssetsForExport(
      settingsBrandingToAssets(settings.psadtBranding),
    ),
    portalIconPath: pkg.portalIcon.path || undefined,
    portalIconFileName: pkg.portalIcon.path ? portalFileName : undefined,
    clientLogPath: clientLogPath(company, pkg.metadata.applicationName),
  };
}

async function resolveConfigPath(): Promise<string> {
  const { ensurePsadtTemplate } = await import("../services/tauriClient");
  const dir = await ensurePsadtTemplate();
  const sep = dir.includes("\\") ? "\\" : "/";
  return `${dir}${sep}Config${sep}config.psd1`;
}
