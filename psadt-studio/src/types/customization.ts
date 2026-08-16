export interface PackageCustomization {
  showPostInstallMessage: boolean;
  postInstallMessage: string;
  postInstallButtonText: string;
  enableRepair: boolean;
  /** Remove desktop shortcuts created by the installer, keeping Start Menu entries. */
  keepDesktopClean: boolean;
}

export function createDefaultCustomization(): PackageCustomization {
  return {
    showPostInstallMessage: false,
    postInstallMessage:
      "Installationen slutfördes. Du kan stänga detta fönster.",
    postInstallButtonText: "OK",
    enableRepair: true,
    keepDesktopClean: true,
  };
}
