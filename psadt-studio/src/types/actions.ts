export type ActionPhase = "install" | "uninstall";

export type ActionType =
  | "installMsi"
  | "installExe"
  | "runPowerShell"
  | "copyFile"
  | "copyFolder"
  | "createFolder"
  | "deleteFile"
  | "deleteFolder"
  | "setRegistry"
  | "removeRegistry"
  | "stopProcess"
  | "closeApplication"
  | "createShortcut"
  | "removeShortcut"
  | "startService"
  | "stopService"
  | "customPowerShell";

export interface BaseAction {
  id: string;
  type: ActionType;
  label: string;
  enabled: boolean;
  notes?: string;
}

export interface InstallMsiAction extends BaseAction {
  type: "installMsi";
  fileName: string;
  productCode: string;
  transforms: string;
  additionalParameters: string;
  repairFromSource: boolean;
}

export interface InstallExeAction extends BaseAction {
  type: "installExe";
  fileName: string;
  silentArguments: string;
  workingDirectory: string;
  waitForChildProcesses: boolean;
}

export interface RunPowerShellAction extends BaseAction {
  type: "runPowerShell";
  scriptPath: string;
  arguments: string;
}

export interface CopyFileAction extends BaseAction {
  type: "copyFile";
  sourceFileName: string;
  destinationPath: string;
  overwrite: boolean;
}

export interface CopyFolderAction extends BaseAction {
  type: "copyFolder";
  sourceFolderName: string;
  destinationPath: string;
  recurse: boolean;
}

export interface CreateFolderAction extends BaseAction {
  type: "createFolder";
  path: string;
}

export interface DeleteFileAction extends BaseAction {
  type: "deleteFile";
  path: string;
}

export interface DeleteFolderAction extends BaseAction {
  type: "deleteFolder";
  path: string;
  recurse: boolean;
}

export type RegistryValueType =
  | "String"
  | "ExpandString"
  | "DWord"
  | "QWord"
  | "MultiString"
  | "Binary";

export interface SetRegistryAction extends BaseAction {
  type: "setRegistry";
  key: string;
  name: string;
  value: string;
  valueType: RegistryValueType;
  wow6432Node: boolean;
}

export interface RemoveRegistryAction extends BaseAction {
  type: "removeRegistry";
  key: string;
  name: string;
  recurse: boolean;
}

export interface StopProcessAction extends BaseAction {
  type: "stopProcess";
  processName: string;
  force: boolean;
}

export interface CloseApplicationAction extends BaseAction {
  type: "closeApplication";
  processName: string;
  promptMessage: string;
}

export interface CreateShortcutAction extends BaseAction {
  type: "createShortcut";
  targetPath: string;
  shortcutPath: string;
  arguments: string;
  iconLocation: string;
}

export interface RemoveShortcutAction extends BaseAction {
  type: "removeShortcut";
  shortcutPath: string;
}

export interface StartServiceAction extends BaseAction {
  type: "startService";
  name: string;
}

export interface StopServiceAction extends BaseAction {
  type: "stopService";
  name: string;
}

export interface CustomPowerShellAction extends BaseAction {
  type: "customPowerShell";
  code: string;
}

export type PackageAction =
  | InstallMsiAction
  | InstallExeAction
  | RunPowerShellAction
  | CopyFileAction
  | CopyFolderAction
  | CreateFolderAction
  | DeleteFileAction
  | DeleteFolderAction
  | SetRegistryAction
  | RemoveRegistryAction
  | StopProcessAction
  | CloseApplicationAction
  | CreateShortcutAction
  | RemoveShortcutAction
  | StartServiceAction
  | StopServiceAction
  | CustomPowerShellAction;

export interface ActionTypeDefinition {
  type: ActionType;
  label: string;
  description: string;
  phase: ActionPhase | "both";
}

export const ACTION_DEFINITIONS: ActionTypeDefinition[] = [
  {
    type: "installMsi",
    label: "Install MSI",
    description: "Start-ADTMsiProcess",
    phase: "both",
  },
  {
    type: "installExe",
    label: "Install EXE",
    description: "Start-ADTProcess",
    phase: "both",
  },
  {
    type: "runPowerShell",
    label: "Run PowerShell script",
    description: "Start-ADTProcess (powershell)",
    phase: "both",
  },
  {
    type: "copyFile",
    label: "Copy file",
    description: "Copy-ADTFile",
    phase: "both",
  },
  {
    type: "copyFolder",
    label: "Copy folder",
    description: "Copy-ADTFile -Recurse",
    phase: "both",
  },
  {
    type: "createFolder",
    label: "Create folder",
    description: "New-ADTFolder",
    phase: "both",
  },
  {
    type: "deleteFile",
    label: "Delete file",
    description: "Remove-ADTFile",
    phase: "both",
  },
  {
    type: "deleteFolder",
    label: "Delete folder",
    description: "Remove-ADTFolder",
    phase: "both",
  },
  {
    type: "setRegistry",
    label: "Set registry key/value",
    description: "Set-ADTRegistryKey",
    phase: "both",
  },
  {
    type: "removeRegistry",
    label: "Remove registry key/value",
    description: "Remove-ADTRegistryKey",
    phase: "both",
  },
  {
    type: "stopProcess",
    label: "Stop process",
    description: "Stop-ADTProcess pattern",
    phase: "both",
  },
  {
    type: "closeApplication",
    label: "Close application prompt",
    description: "Show-ADTInstallationPrompt",
    phase: "install",
  },
  {
    type: "createShortcut",
    label: "Create shortcut",
    description: "New-ADTShortcut",
    phase: "both",
  },
  {
    type: "removeShortcut",
    label: "Remove shortcut",
    description: "Remove shortcut file",
    phase: "uninstall",
  },
  {
    type: "startService",
    label: "Start service",
    description: "Start-ADTServiceAndDependencies",
    phase: "both",
  },
  {
    type: "stopService",
    label: "Stop service",
    description: "Stop-ADTServiceAndDependencies",
    phase: "both",
  },
  {
    type: "customPowerShell",
    label: "Custom PowerShell",
    description: "Arbitrary ADT v4 commands",
    phase: "both",
  },
];
