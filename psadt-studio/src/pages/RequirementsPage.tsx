import { useApp } from "../store/AppContext";

export function RequirementsPage() {
  const { pkg } = useApp();
  if (!pkg) return null;

  return (
    <div className="panel">
      <h3 className="panel-title">Requirements (MVP placeholder)</h3>
      <p className="muted">
        Disk space, OS version, and dependency checks will be configured here in a
        future release. Use Custom PowerShell actions with ADT test functions such as{" "}
        <code>Test-ADTNetworkConnection</code> or <code>Get-ADTFreeDiskSpace</code> for
        now.
      </p>
      <ul>
        <li>Architecture: {pkg.metadata.architecture}</li>
        <li>Install behavior: {pkg.metadata.installBehavior}</li>
        <li>Restart: {pkg.metadata.restartBehavior}</li>
      </ul>
    </div>
  );
}
