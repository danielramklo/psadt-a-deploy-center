export interface InstallArguments {
  /** MSI arguments, e.g. /qn /norestart */
  msiArguments: string;
  /** EXE silent arguments, e.g. /S or /verysilent */
  exeSilentArguments: string;
  /** Public MSI properties / extra switches, e.g. LICENSEKEY="{LicenseKey}" */
  customProperties: string;
  /** Transform files (.mst), semicolon separated */
  transforms: string;
  /** Logging arguments, e.g. /l*v "$logPath" */
  logArguments: string;
  /** Suppress reboots during install */
  suppressReboot: boolean;
}

export interface UninstallArguments {
  msiArguments: string;
  exeUninstallArguments: string;
  productCode: string;
  customUninstallString: string;
}

export interface RepairArguments {
  enabled: boolean;
  command: string;
  arguments: string;
}

export interface PackageArguments {
  install: InstallArguments;
  uninstall: UninstallArguments;
  repair: RepairArguments;
}

export function createDefaultArguments(): PackageArguments {
  return {
    install: {
      msiArguments: "/qn",
      exeSilentArguments: "",
      customProperties: "",
      transforms: "",
      logArguments: "",
      suppressReboot: true,
    },
    uninstall: {
      msiArguments: "/qn",
      exeUninstallArguments: "",
      productCode: "",
      customUninstallString: "",
    },
    repair: {
      enabled: false,
      command: "",
      arguments: "",
    },
  };
}

export function normalizeArguments(
  partial: Partial<PackageArguments> | undefined,
): PackageArguments {
  const base = createDefaultArguments();
  if (!partial) return base;
  return {
    install: { ...base.install, ...partial.install },
    uninstall: { ...base.uninstall, ...partial.uninstall },
    repair: { ...base.repair, ...partial.repair },
  };
}
