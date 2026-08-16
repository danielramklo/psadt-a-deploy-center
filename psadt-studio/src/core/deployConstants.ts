/** Machine-wide product name written to registry PackageEngine and documentation. */
export const PACKAGE_ENGINE = "PSADT - A Deploy Center";

/** Author credit shown in generated documentation footers. */
export const PACKAGE_ENGINE_AUTHOR = "Daniel Ramklo";
export const PACKAGE_ENGINE_AUTHOR_EMAIL = "daniel@ramklo.se";
export const PACKAGE_ENGINE_AUTHOR_URL = "www.ramklo.se";
/** Full credit line: "PSADT - A Deploy Center by Daniel Ramklo (www.ramklo.se)". */
export const PACKAGE_ENGINE_CREDIT = `${PACKAGE_ENGINE} by ${PACKAGE_ENGINE_AUTHOR} (${PACKAGE_ENGINE_AUTHOR_URL})`;

export const PSADT_VERSION = "4.1.8";

export const DEPLOYMENT_INSTALL_CMD =
  "%SystemRoot%\\sysnative\\WindowsPowerShell\\v1.0\\powershell.exe -ExecutionPolicy Bypass -File .\\Invoke-AppDeployToolkit.ps1 -DeploymentType Install -DeployMode Silent";

export const DEPLOYMENT_UNINSTALL_CMD =
  "%SystemRoot%\\sysnative\\WindowsPowerShell\\v1.0\\powershell.exe -ExecutionPolicy Bypass -File .\\Invoke-AppDeployToolkit.ps1 -DeploymentType Uninstall -DeployMode Silent";

export const DEPLOYMENT_REPAIR_CMD =
  "%SystemRoot%\\sysnative\\WindowsPowerShell\\v1.0\\powershell.exe -ExecutionPolicy Bypass -File .\\Invoke-AppDeployToolkit.ps1 -DeploymentType Repair -DeployMode Silent";
