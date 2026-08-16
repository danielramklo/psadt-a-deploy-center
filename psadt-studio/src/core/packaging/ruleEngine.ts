import type {
  DetectionRule,
  PackageStep,
  PackagingAnalysis,
  PackagingInput,
  PackagingWarning,
  SourceReference,
} from "../../types/packagingAnalysis";
import { DEFAULT_EXIT_CODES } from "./exitCodes";
import {
  buildIntuneInstructions,
  buildSccmInstructions,
} from "./deploymentInstructions";
import { generateDetectionScript } from "./detectionScript";
import {
  matchComplexAppProfile,
  type ComplexAppProfile,
  type ProfileContext,
} from "./knownComplexApps";
import {
  isUnc,
  looksPerMachine,
  looksPerUser,
  recommendedStagingPath,
} from "./pathHelpers";
import { validateSilentInstallSource } from "./silentSourceValidation";

let stepCounter = 0;
function step(
  kind: PackageStep["kind"],
  description: string,
  command?: string,
  sourceRef?: string,
): PackageStep {
  stepCounter += 1;
  return { id: `step-${stepCounter}`, kind, description, command, sourceRef };
}

function gatherFileNames(input: PackagingInput): {
  licenseNames: string[];
  configNames: string[];
  hasUncFile: boolean;
} {
  const licenseNames = (input.licenseFiles ?? []).map((f) => f.fileName);
  const configNames = (input.additionalFiles ?? [])
    .filter((f) => f.purpose === "config" || f.purpose === "transform")
    .map((f) => f.fileName);
  const allPaths = [
    ...(input.licenseFiles ?? []),
    ...(input.additionalFiles ?? []),
  ].map((f) => f.sourcePath ?? f.relativePath ?? f.fileName);
  const hasUncFile = allPaths.some((p) => isUnc(p));
  return { licenseNames, configNames, hasUncFile };
}

interface ResolvedContext {
  context: "system" | "user";
  scope: "machine" | "user";
  confidence: PackagingAnalysis["contextConfidence"];
  installFolderExpr: string;
}

function resolveContext(
  input: PackagingInput,
  profile: ComplexAppProfile | null,
): ResolvedContext {
  if (profile) {
    return {
      context: profile.recommendedContext,
      scope: profile.recommendedScope,
      confidence: "vendor-confirmed",
      installFolderExpr:
        input.installFolderHint?.trim() ||
        profile.recommendedInstallFolder ||
        "$env:ProgramFiles\\" + (input.appName || "App"),
    };
  }

  const hint = input.installFolderHint;
  const perUser = looksPerUser(hint);
  const perMachine = looksPerMachine(hint);

  let scope: "machine" | "user" = "machine";
  let context: "system" | "user" = "system";
  let confidence: PackagingAnalysis["contextConfidence"] = "generic";

  if (input.installScope === "machine") {
    scope = "machine";
  } else if (input.installScope === "user") {
    scope = "user";
  } else if (perUser && !perMachine) {
    scope = "user";
    confidence = "external-confirmed";
  } else {
    scope = "machine";
  }

  if (input.installContext === "system") {
    context = "system";
  } else if (input.installContext === "user") {
    context = "user";
  } else {
    context = scope === "user" ? "user" : "system";
  }

  const installFolderExpr =
    hint?.trim() ||
    (scope === "user"
      ? "$env:LOCALAPPDATA\\" + (input.appName || "App")
      : "$env:ProgramFiles\\" + (input.appName || "App"));

  return { context, scope, confidence, installFolderExpr };
}

export function analyzePackaging(input: PackagingInput): PackagingAnalysis {
  stepCounter = 0;
  const profile = matchComplexAppProfile({
    appName: input.appName,
    vendor: input.vendor,
    installerFileName: input.installerFileName,
  });

  const companyName = (input.companyName || "CompanyName").trim() || "CompanyName";
  const stagingPath = recommendedStagingPath(companyName, input.appName || "App");
  const { licenseNames, configNames, hasUncFile } = gatherFileNames(input);

  const resolved = resolveContext(input, profile);
  const hasLicense = (input.licenseFiles?.length ?? 0) > 0 || (profile?.requiresLicenseFile ?? false);
  const hasConfig = configNames.length > 0;
  const hasAdditional =
    (input.additionalFiles?.length ?? 0) > 0 || (input.licenseFiles?.length ?? 0) > 0;

  const stageLocally = input.stageFilesLocally !== false; // default to robust local staging
  const uncInServer = isUnc(input.serverAddress);
  const requiresNetworkAccess = hasUncFile || uncInServer;

  const silentSource = validateSilentInstallSource({
    appName: input.appName,
    vendor: input.vendor,
    installerType: input.installerType,
    installerFileName: input.installerFileName,
    proposedCommand: profile?.silentSwitch,
    documentationUrl: input.documentationUrl,
  });

  // ---- Detection rules ----
  const profileCtx: ProfileContext = {
    appName: input.appName,
    companyName,
    serverAddress: input.serverAddress,
    installFolder: resolved.installFolderExpr,
    stagingPath,
    licenseFileName: licenseNames[0],
  };

  let detectionRules: DetectionRule[];
  if (profile) {
    detectionRules = profile.detectionRules(profileCtx);
  } else if (input.installerType === "msi") {
    detectionRules = [
      {
        id: "msi-productcode",
        type: "msiProductCode",
        summary: "MSI ProductCode (läs ut från MSI)",
        value: "{PRODUCT-CODE-GUID}",
        mustVerifyAfterTest: true,
        recommended: true,
      },
    ];
  } else {
    detectionRules = [
      {
        id: "generic-folder",
        type: "folder",
        summary: "Installationsmapp finns",
        value: resolved.installFolderExpr.replace("$env:ProgramFiles", "C:\\Program Files"),
        mustVerifyAfterTest: true,
        recommended: true,
      },
      {
        id: "generic-script",
        type: "script",
        summary: "Custom detection-script tills huvud-EXE är känd",
        value: "Detect-Application.ps1",
        mustVerifyAfterTest: true,
        recommended: true,
      },
    ];
  }

  const knownMainExe = undefined; // unknown until a test install confirms it
  const detectionScript = generateDetectionScript({
    appName: input.appName || "App",
    installFolder: resolved.installFolderExpr,
    knownMainExe,
  });

  // ---- Steps ----
  const preInstallSteps: PackageStep[] = [];
  const installSteps: PackageStep[] = [];
  const postInstallSteps: PackageStep[] = [];

  const requiresSystemProfileDesktop =
    profile?.requiresSystemProfileDesktop ?? resolved.context === "system";

  if (stageLocally && hasAdditional) {
    preInstallSteps.push(
      step(
        "createDir",
        `Skapa lokal staging-mapp ${stagingPath}`,
        `New-Item -Path "${stagingPath}" -ItemType Directory -Force`,
      ),
    );
    for (const lf of input.licenseFiles ?? []) {
      preInstallSteps.push(
        step(
          "copy",
          `Kopiera licensfil ${lf.fileName} till staging`,
          `Copy-Item -Path "$PSScriptRoot\\Files\\${lf.fileName}" -Destination "${stagingPath}\\${lf.fileName}" -Force`,
          "license",
        ),
      );
    }
    for (const cf of input.additionalFiles ?? []) {
      preInstallSteps.push(
        step(
          "copy",
          `Kopiera ${cf.purpose ?? "fil"} ${cf.fileName} till staging`,
          `Copy-Item -Path "$PSScriptRoot\\Files\\${cf.fileName}" -Destination "${stagingPath}\\${cf.fileName}" -Force`,
        ),
      );
    }
  }

  if (requiresSystemProfileDesktop) {
    preInstallSteps.push(
      step(
        "createDir",
        "Skapa systemprofile\\Desktop (krävs vid SYSTEM-installation)",
        'New-Item -Path "C:\\Windows\\System32\\config\\systemprofile\\Desktop" -ItemType Directory -Force',
      ),
    );
  }

  installSteps.push(
    step(
      "execute",
      `Kör tyst installation (${silentSource.silentSwitch || "se switch"})`,
      "Start-Process -FilePath $Installer -ArgumentList $Arguments -Wait -NoNewWindow",
      silentSource.source,
    ),
  );

  postInstallSteps.push(
    step(
      "registry",
      "Skriv installations-status i HKLM för detection/inventering",
      `Set-ADTRegistryKey -Key "HKLM:\\SOFTWARE\\${companyName}\\InstalledApps\\${input.appName}" -Name "InstallStatus" -Value "Installed" -Type String`,
    ),
  );

  // ---- Commands ----
  const installCommand = silentSource.silentSwitch || "(okänd – verifiera)";
  const uninstallCommand = profile?.uninstallCommand;

  // ---- Warnings ----
  const warnings: PackagingWarning[] = [];
  if (profile) {
    warnings.push(...profile.warnings(profileCtx));
  }

  if (!profile && looksPerUser(input.installFolderHint) && resolved.context === "system") {
    warnings.push({
      id: "peruser-system",
      severity: "warning",
      title: "Per-user installation deployas som SYSTEM",
      detail:
        "Installationsmappen ser ut att ligga under användarprofilen (AppData/LocalAppData). " +
        "SYSTEM-kontot har inte den inloggade användarens profil, så installationen kan " +
        "hamna fel eller misslyckas.",
      recommendation:
        "Installera per-machine (Program Files/ProgramData), eller deploya i användarkontext " +
        "om leverantören kräver per-user.",
    });
  }

  if (requiresNetworkAccess && resolved.context === "system") {
    warnings.push({
      id: "unc-system",
      severity: "warning",
      title: "Nätverks-/UNC-resurs används vid SYSTEM-installation",
      detail:
        "SYSTEM-kontot på klienten har normalt inte användarens nätverksbehörighet. UNC-sökvägar " +
        "kan därför fallera vid Intune/SCCM-installation som SYSTEM.",
      recommendation:
        `Paketera filen lokalt i .intunewin och kopiera till ${stagingPath} före installation, ` +
        "eller ge datorobjektet rättigheter till sharet.",
    });
  }

  if (silentSource.isGuess) {
    warnings.push({
      id: "silent-uncertain",
      severity: "critical",
      title: "Osäker tyst switch",
      detail:
        "Det finns ingen bekräftad källa för tyst installation av denna EXE. En felaktig switch " +
        "kan göra att installationen inte gör något (men ändå returnerar exit 0).",
      recommendation:
        "Verifiera switch mot tillverkarens dokumentation eller kör i Windows Sandbox innan utrullning.",
    });
  }

  if (detectionRules.some((r) => r.mustVerifyAfterTest)) {
    warnings.push({
      id: "detection-verify",
      severity: "info",
      title: "Detection måste verifieras efter testinstallation",
      detail:
        "Huvud-EXE/exakt detection är inte säkert känd innan paketet testats. Kör i Sandbox och " +
        "välj installerad EXE/registernyckel efteråt.",
    });
  }

  // ---- Source references ----
  const sourceReferences: SourceReference[] = [];
  if (profile) {
    sourceReferences.push(...profile.sourceReferences);
  }
  sourceReferences.push({
    id: "silent-source",
    label: "Tyst install-källa",
    detail: `${silentSource.statusLabel} (${silentSource.source}).`,
    url: silentSource.sourceUrl,
    confidence: silentSource.confidence,
  });
  if (input.documentationUrl?.trim()) {
    sourceReferences.push({
      id: "user-doc",
      label: "Användarens dokumentationslänk",
      detail: input.documentationUrl.trim(),
      url: input.documentationUrl.trim(),
      confidence: "external-confirmed",
    });
  }

  // ---- Platform instructions ----
  const instructionInput = {
    installContext: resolved.context,
    architecture: "64-bit",
    detectionRules,
    detectionScript,
    exitCodes: DEFAULT_EXIT_CODES,
    hasUncRisk: requiresNetworkAccess,
    requiresSystemProfileDesktop,
  };

  const wantsIntune =
    input.deploymentPlatform === "intune" || input.deploymentPlatform === "both";
  const wantsSccm =
    input.deploymentPlatform === "sccm" || input.deploymentPlatform === "both";

  return {
    appName: input.appName || "App",
    vendor: input.vendor,
    version: input.version,
    installerType: input.installerType,
    recommendedContext: resolved.context,
    recommendedScope: resolved.scope,
    contextConfidence: resolved.confidence,

    requiresPreCopy: stageLocally && hasAdditional,
    requiresUserProfile: resolved.scope === "user",
    requiresSystemProfileDesktop,
    requiresNetworkAccess,
    requiresLicenseFile: hasLicense,
    requiresRegistry: true,
    requiresConfigFile: hasConfig,

    silentSource,
    installCommand,
    uninstallCommand,
    repairCommand: undefined,

    recommendedStagingPath: stageLocally && hasAdditional ? stagingPath : undefined,

    detectionRules,
    preInstallSteps,
    installSteps,
    postInstallSteps,

    warnings,
    intuneInstructions: wantsIntune ? buildIntuneInstructions(instructionInput) : undefined,
    sccmInstructions: wantsSccm ? buildSccmInstructions(instructionInput) : undefined,
    sourceReferences,
    exitCodes: DEFAULT_EXIT_CODES,
    matchedProfileId: profile?.id,
  };
}
