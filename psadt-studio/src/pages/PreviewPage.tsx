import { generateFullPreview } from "../core/codeGenerator";
import { useApp } from "../store/AppContext";

export function PreviewPage() {
  const { pkg } = useApp();
  if (!pkg) return null;

  const code = generateFullPreview(pkg.installActions, pkg.uninstallActions);

  return (
    <div className="panel">
      <h3 className="panel-title">Generated PSADT v4 PowerShell</h3>
      <p className="muted">
        Uses ADT-prefixed cmdlets only (Start-ADTMsiProcess, Start-ADTProcess,
        Set-ADTRegistryKey, Copy-ADTFile, Write-ADTLogEntry, etc.). Dot-source from{" "}
        <code>Invoke-AppDeployToolkit.ps1</code> after <code>Open-ADTSession</code>.
      </p>
      <pre className="code-preview">{code}</pre>
    </div>
  );
}
