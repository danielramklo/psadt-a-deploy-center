import { describe, it, expect } from "vitest";
import {
  generateActionCode,
  suggestPhaseScript,
  generateDetectionIntuneScript,
  generateIntuneDetectionScriptForPackage,
} from "../codeGenerator";
import { generateInvokeAppDeployToolkit } from "../invokeScriptGenerator";
import {
  validateGeneratedScript,
  findUncommentedHelpText,
  validateCommandLine,
} from "../validation/psadtValidation";
import { createAction, createEmptyPackage } from "../packageFactory";
import { createDefaultRegistryTracking } from "../../types/registryTracking";
import { createDefaultCustomization } from "../../types/customization";
import { createDefaultDeploymentOverrides } from "../../types/deploymentOverrides";
import type { InstallMsiAction, InstallExeAction } from "../../types/actions";
import type { DetectionRule } from "../../types/detection";
import { resolveBuildResultPaths } from "../../components/build/BuildProgressModal";

function msi(fileName: string, productCode = "", extra = ""): InstallMsiAction {
  const a = createAction("installMsi") as InstallMsiAction;
  a.fileName = fileName;
  a.productCode = productCode;
  a.additionalParameters = extra;
  return a;
}

function exe(fileName: string, args: string): InstallExeAction {
  const a = createAction("installExe") as InstallExeAction;
  a.fileName = fileName;
  a.silentArguments = args;
  a.waitForChildProcesses = false;
  return a;
}

const TEMPLATE = [
  "$adtSession = @{",
  "    AppVendor = ''",
  "    AppName = ''",
  "    AppVersion = ''",
  "    AppArch = ''",
  "    AppScriptAuthor = ''",
  "    AppScriptDate = ''",
  "}",
  "function Install-ADTDeployment {",
  "    ## <Perform Installation tasks here>",
  "    ## <Perform Post-Installation tasks here>",
  "}",
  "function Uninstall-ADTDeployment {",
  "    ## <Perform Uninstallation tasks here>",
  "    ## <Perform Post-Uninstallation tasks here>",
  "}",
  "function Repair-ADTDeployment {",
  "    ## <Perform Repair tasks here>",
  "}",
].join("\n");

function buildInvoke(opts: {
  install?: InstallMsiAction | InstallExeAction;
  uninstall?: InstallMsiAction | InstallExeAction;
  repair?: InstallMsiAction | InstallExeAction;
  enableRepair?: boolean;
  overrides?: ReturnType<typeof createDefaultDeploymentOverrides>;
}): string {
  return generateInvokeAppDeployToolkit({
    templateContent: TEMPLATE,
    session: {
      appVendor: "Vendor",
      appName: "App",
      appVersion: "1.0.0",
      appArch: "x64",
      appScriptAuthor: "PSADT Studio",
      appScriptDate: "2026-01-01",
    },
    installActions: opts.install ? [opts.install] : [],
    uninstallActions: opts.uninstall ? [opts.uninstall] : [],
    repairActions: opts.repair ? [opts.repair] : [],
    registryTracking: { ...createDefaultRegistryTracking(), enabled: true },
    customization: { ...createDefaultCustomization(), enableRepair: opts.enableRepair ?? false },
    publisher: "Vendor",
    productCode: "{11111111-1111-1111-1111-111111111111}",
    deploymentOverrides: opts.overrides,
  });
}

describe("Test 1 – MSI install/uninstall/repair", () => {
  const code = "{AAAAAAAA-1111-2222-3333-444444444444}";

  it("install uses -FilePath and never -ProductCode", () => {
    const out = generateActionCode(msi("Application.msi", code), "install");
    expect(out).toContain("Start-ADTMsiProcess");
    expect(out).toContain("-Action 'Install'");
    expect(out).toContain("$MsiPath = Join-Path -Path $adtSession.DirFiles -ChildPath $MsiFile");
    expect(out).toContain("Test-Path -LiteralPath $MsiPath");
    expect(out).toContain("Start-ADTMsiProcess -Action 'Install' -FilePath $MsiPath");
    expect(out).not.toContain("-ProductCode");
  });

  it("uninstall uses -ProductCode and never -FilePath", () => {
    const out = generateActionCode(msi("Application.msi", code), "uninstall");
    expect(out).toContain("-Action 'Uninstall'");
    expect(out).toContain(`-ProductCode '${code}'`);
    expect(out).not.toContain("-FilePath");
  });

  it("repair uses -ProductCode", () => {
    const out = generateActionCode(msi("Application.msi", code), "repair");
    expect(out).toContain("-Action 'Repair'");
    expect(out).toContain("-ProductCode");
    expect(out).not.toContain("-FilePath");
  });

  it("never combines -FilePath and -ProductCode in any phase", () => {
    for (const phase of ["install", "uninstall", "repair"] as const) {
      const out = generateActionCode(msi("Application.msi", code), phase);
      const hasBoth = out.includes("-FilePath") && out.includes("-ProductCode");
      expect(hasBoth).toBe(false);
    }
  });
});

describe("Test 2 – MSI extra properties", () => {
  it("emits -AdditionalArgumentList and never -AdditionalParameters", () => {
    const out = generateActionCode(
      msi("Application.msi", "", "ALLUSERS=1 SERVER=SERVER01"),
      "install",
    );
    expect(out).toContain("-AdditionalArgumentList 'ALLUSERS=1', 'SERVER=SERVER01'");
    expect(out).not.toContain("-AdditionalParameters");
  });
});

describe("Test 3 – EXE different commands per action + manual override persists", () => {
  it("install/uninstall can differ", () => {
    const install = suggestPhaseScript("install", [exe("Setup.exe", "/silent")]);
    const uninstall = suggestPhaseScript("uninstall", [exe("Uninstall.exe", "/quiet")]);
    expect(install).toContain("$ExePath = Join-Path -Path $adtSession.DirFiles -ChildPath $ExeFile");
    expect(install).toContain("Start-ADTProcess -FilePath $ExePath");
    expect(install).toContain("-ArgumentList '/silent'");
    expect(uninstall).toContain("Uninstall.exe");
    expect(uninstall).toContain("'/quiet'");
  });

  it("manual override is used verbatim and not overwritten", () => {
    const overrides = createDefaultDeploymentOverrides();
    overrides.uninstall = {
      mode: "manual",
      manualScript: "Start-ADTProcess -FilePath 'VendorUninstall.exe' -ArgumentList '/S'",
    };
    const out = buildInvoke({
      install: exe("Setup.exe", "/silent"),
      uninstall: exe("Uninstall.exe", "/quiet"),
      overrides,
    });
    expect(out).toContain("VendorUninstall.exe");
    expect(out).toContain("'/S'");
    // The auto-generated uninstall command must NOT appear.
    expect(out).not.toContain("$ExeFile = 'Uninstall.exe'");
    expect(out).not.toContain("'/quiet'");
  });
});

describe("Test 4 – Repair disabled", () => {
  it("produces no executable repair command", () => {
    const out = buildInvoke({
      install: msi("Application.msi"),
      enableRepair: false,
    });
    expect(out).toContain("Repair is not configured");
    expect(out).not.toMatch(/Start-ADTMsiProcess -Action 'Repair'/);
  });
});

describe("Test 5 – Help text never executable", () => {
  it("generated phase scripts contain no uncommented support text", () => {
    const script = suggestPhaseScript("install", [msi("Application.msi")]);
    expect(findUncommentedHelpText(script)).toHaveLength(0);
  });

  it("detects raw support text as an error", () => {
    const bad = [
      "Phase: Install Actions",
      "Do not edit core PSAppDeployToolkit module files.",
      "Dot-source this file from Invoke-AppDeployToolkit.ps1 after Open-ADTSession.",
      "Start-ADTMsiProcess -Action 'Install' -FilePath 'x.msi'",
    ].join("\n");
    const findings = findUncommentedHelpText(bad);
    expect(findings.length).toBeGreaterThanOrEqual(3);
    expect(findings.every((f) => f.severity === "error")).toBe(true);
  });

  it("accepts the same text when commented", () => {
    const good = [
      "# Phase: Install Actions",
      "# Do not edit core PSAppDeployToolkit module files.",
      "Start-ADTMsiProcess -Action 'Install' -FilePath 'x.msi'",
    ].join("\n");
    expect(findUncommentedHelpText(good)).toHaveLength(0);
  });
});

describe("validateCommandLine – PSADT v4.1.x rules", () => {
  it("flags both -FilePath and -ProductCode", () => {
    const f = validateCommandLine(
      "Start-ADTMsiProcess -Action 'Install' -FilePath 'x.msi' -ProductCode '{GUID}'",
    );
    expect(f.some((x) => x.rule === "msi-filepath-and-productcode")).toBe(true);
  });

  it("flags -AdditionalParameters", () => {
    const f = validateCommandLine(
      "Start-ADTMsiProcess -Action 'Install' -FilePath 'x.msi' -AdditionalParameters '/qn'",
    );
    expect(f.some((x) => x.rule === "msi-additionalparameters")).toBe(true);
  });

  it("accepts a clean MSI install", () => {
    const f = validateCommandLine(
      "Start-ADTMsiProcess -Action 'Install' -FilePath 'Application.msi'",
    );
    expect(f.filter((x) => x.severity === "error")).toHaveLength(0);
  });

  it("warns on -ArgumentList with MSI", () => {
    const f = validateCommandLine(
      "Start-ADTMsiProcess -Action 'Install' -FilePath 'x.msi' -ArgumentList '/qn'",
    );
    expect(f.some((x) => x.rule === "msi-argumentlist-override")).toBe(true);
  });
});

describe("Test 9 – Full export validation", () => {
  it("generated Invoke script passes validation and has no leaked help text", () => {
    const out = buildInvoke({
      install: msi("Application.msi", "", "ALLUSERS=1"),
      uninstall: msi("Application.msi", "{BBBBBBBB-1111-2222-3333-444444444444}"),
      enableRepair: false,
    });
    const result = validateGeneratedScript(out);
    expect(result.errors).toHaveLength(0);
    expect(findUncommentedHelpText(out)).toHaveLength(0);
  });

  it("uses a runtime timestamp for registry tracking, not a build-time date", () => {
    const out = buildInvoke({ install: msi("Application.msi") });
    // Date/time are captured at RUNTIME via Get-Date, per the registry schema
    // (InstallDate = yyyy-MM-dd, InstallTime = HH:mm:ss).
    expect(out).toContain("$installDate = Get-Date -Format 'yyyy-MM-dd'");
    expect(out).toContain("$installTime = Get-Date -Format 'HH:mm:ss'");
    expect(out).toContain("-Name 'InstallDate' -Value $installDate");
    expect(out).toContain("-Name 'InstallTime' -Value $installTime");
    // Never a hard-coded build-time literal date.
    expect(out).not.toMatch(/-Name 'InstallDate' -Value '20\d\d-\d\d-\d\d'/);
  });

  it("never emits invalid MSI folder FilePath usage", () => {
    const out = buildInvoke({
      install: msi("Application.msi"),
      uninstall: msi("Application.msi", "{BBBBBBBB-1111-2222-3333-444444444444}"),
    });
    expect(out).not.toContain("-FilePath $($adtSession.DirFiles)");
    expect(out).not.toContain("-FilePath $adtSession.DirFiles");
    expect(out).not.toContain("-FilePath ${adtSession.DirFiles}");
  });

  it("detection script outputs Detected and exit 0", () => {
    const rules: DetectionRule[] = [
      {
        id: "r1",
        type: "registryKeyExists",
        label: "Registry key",
        enabled: true,
        key: "HKLM:\\SOFTWARE\\Contoso\\App",
      },
    ];
    const script = generateDetectionIntuneScript(rules);
    expect(script).toContain('Write-Output "Detected"');
    expect(script).toContain("exit 0");
  });

  it("throws if MSI install action has no file name", () => {
    const a = msi("");
    expect(() => generateActionCode(a, "install")).toThrow(
      /requires either a valid \.msi file name or ProductCode/i,
    );
  });

  it("builds MSI detection script with ProductCode + tracking fallback", () => {
    const pkg = createEmptyPackage();
    pkg.packageMode = "msi";
    pkg.metadata.applicationName = "Telia Touchpoint Plus";
    pkg.metadata.version = "5.10.5";
    pkg.msiMetadata = {
      productName: "Telia Touchpoint Plus",
      productVersion: "5.10.5",
      manufacturer: "Telia",
      productCode: "{88E28BFB-19C4-4A7C-A3AB-07815E950E58}",
      upgradeCode: "",
      fileName: "teliaplus.msi",
      filePath: "C:\\tmp\\teliaplus.msi",
    };
    const script = generateIntuneDetectionScriptForPackage(pkg, "Ramklo");
    expect(script).toContain("$ProductCode = '{88E28BFB-19C4-4A7C-A3AB-07815E950E58}'");
    expect(script).toContain('Write-Output "Detected"');
    expect(script).toContain("exit 0");
    expect(script).toContain("exit 1");
  });

  it("resolves build result paths from explicit absolute fields", () => {
    const resolved = resolveBuildResultPaths({
      projectRootPath: "C:\\Packages\\App_1.0.0",
      packageBuildPath: "C:\\Packages\\App_1.0.0\\Build",
      intuneWinOutputPath: "C:\\Packages\\App_1.0.0\\IntuneWin",
      intuneWinFilePath: "C:\\Packages\\App_1.0.0\\IntuneWin\\App.intunewin",
      detectionScriptPath: "C:\\Packages\\App_1.0.0\\Detection_App_1.0.0.ps1",
      invokeAppDeployToolkitPath:
        "C:\\Packages\\App_1.0.0\\Invoke-AppDeployToolkit.ps1",
      readmePath: "C:\\Packages\\App_1.0.0\\README.md",
      documentationPath: "C:\\Packages\\App_1.0.0\\README.md",
      dossierPath: "C:\\Packages\\App_1.0.0\\Package-Dossier.html",
      intuneInstallInfoPath: "C:\\Packages\\App_1.0.0\\IntuneWin\\Intune-Install-Info.txt",
      readmeIntunePath: "C:\\Packages\\App_1.0.0\\README_Intune.txt",
    });
    expect(resolved.packageFolder).toBe("C:\\Packages\\App_1.0.0");
    expect(resolved.intuneFolder).toBe("C:\\Packages\\App_1.0.0\\IntuneWin");
    expect(resolved.intuneWinFile).toBe(
      "C:\\Packages\\App_1.0.0\\IntuneWin\\App.intunewin",
    );
    expect(resolved.detectionScriptPath).toBe(
      "C:\\Packages\\App_1.0.0\\Detection_App_1.0.0.ps1",
    );
    expect(resolved.invokeAppDeployToolkitPath).toBe(
      "C:\\Packages\\App_1.0.0\\Invoke-AppDeployToolkit.ps1",
    );
    expect(resolved.documentationPath).toBe("C:\\Packages\\App_1.0.0\\README.md");
    expect(resolved.dossierPath).toBe("C:\\Packages\\App_1.0.0\\Package-Dossier.html");
    expect(resolved.intuneInstallInfoPath).toBe(
      "C:\\Packages\\App_1.0.0\\IntuneWin\\Intune-Install-Info.txt",
    );
  });
});
