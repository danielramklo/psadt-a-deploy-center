import { createAction, createSourceFile, touchPackage } from "./packageFactory";
import type { PsadtStudioPackage } from "../types/package";
import { createEmptyPackage } from "./packageFactory";
import type {
  CopyFileAction,
  InstallExeAction,
  InstallMsiAction,
  RemoveRegistryAction,
  SetRegistryAction,
} from "../types/actions";

/** Example package for immediate UI testing without creating files on disk. */
export function createSamplePackage(): PsadtStudioPackage {
  let pkg = createEmptyPackage();
  pkg.metadata.applicationName = "7-Zip";
  pkg.metadata.version = "24.09";
  pkg.metadata.publisher = "Igor Pavlov";
  pkg.metadata.description =
    "Example PSADT v4 deployment for 7-Zip using PSADT Studio MVP.";
  pkg.metadata.architecture = "x64";
  pkg.metadata.outputFolder = "C:\\PSADT\\Output";

  pkg.sourceFiles = [
    createSourceFile("C:\\Deploy\\Source\\7z2409-x64.msi", "7z2409-x64.msi"),
    createSourceFile("C:\\Deploy\\Source\\7zFM.exe", "7zFM.exe"),
  ];
  pkg.sourceFiles[0].productCode = "{23170F69-40C1-270A-1000-000108000000}";
  pkg.sourceFiles[0].silentSwitches = "/qn";

  const msiInstall = createAction("installMsi", "Install 7-Zip MSI") as InstallMsiAction;
  msiInstall.fileName = "7z2409-x64.msi";
  msiInstall.productCode = "{23170F69-40C1-270A-1000-000108000000}";
  msiInstall.additionalParameters = "/qn /norestart";

  const exeInstall = createAction("installExe", "Install 7-Zip File Manager") as InstallExeAction;
  exeInstall.fileName = "7zFM.exe";
  exeInstall.silentArguments = "/S";

  const regInstall = createAction("setRegistry", "Mark 7-Zip installed") as SetRegistryAction;
  regInstall.key = "HKLM:\\SOFTWARE\\Ramklo\\InstalledApps\\7-Zip";
  regInstall.name = "Installed";
  regInstall.value = "1";
  regInstall.valueType = "DWord";

  const copyInstall = createAction("copyFile", "Copy readme") as CopyFileAction;
  copyInstall.sourceFileName = "readme.txt";
  copyInstall.destinationPath = "C:\\Program Files\\7-Zip\\readme-studio.txt";

  pkg.installActions = [msiInstall, exeInstall, regInstall, copyInstall];

  const msiUninstall = createAction("installMsi", "Uninstall 7-Zip MSI") as InstallMsiAction;
  msiUninstall.fileName = "7z2409-x64.msi";
  msiUninstall.productCode = "{23170F69-40C1-270A-1000-000108000000}";
  msiUninstall.additionalParameters = "/qn";

  const regUninstall = createAction("removeRegistry", "Remove install marker") as RemoveRegistryAction;
  regUninstall.key = "HKLM:\\SOFTWARE\\Ramklo\\InstalledApps\\7-Zip";
  regUninstall.name = "Installed";

  pkg.uninstallActions = [msiUninstall, regUninstall];

  pkg.detectionRules = [
    {
      id: crypto.randomUUID(),
      type: "msiProductCode",
      label: "7-Zip MSI product code",
      enabled: true,
      productCode: "{23170F69-40C1-270A-1000-000108000000}",
    },
    {
      id: crypto.randomUUID(),
      type: "fileExists",
      label: "7z.exe exists",
      enabled: true,
      path: "C:\\Program Files\\7-Zip\\7z.exe",
    },
  ];

  pkg.buildSettings.deploymentFolderName = "7-Zip-Deployment";
  pkg.packageMode = "msi";
  pkg = touchPackage(pkg);
  pkg.isDirty = false;
  return pkg;
}
