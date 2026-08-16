import { open } from "@tauri-apps/plugin-dialog";
import { useApp } from "../store/AppContext";
import type { Architecture, InstallBehavior, RestartBehavior } from "../types/package";

export function PackageInfoPage() {
  const { pkg, updatePackage } = useApp();
  if (!pkg) return null;

  const setMeta = (partial: Partial<typeof pkg.metadata>) => {
    updatePackage((p) => ({
      ...p,
      metadata: { ...p.metadata, ...partial },
      buildSettings: {
        ...p.buildSettings,
        deploymentFolderName:
          partial.applicationName !== undefined
            ? `${partial.applicationName || p.metadata.applicationName}-Deployment`
            : p.buildSettings.deploymentFolderName,
      },
    }));
  };

  const pickOutputFolder = async () => {
    const selected = await open({ directory: true, multiple: false });
    if (selected && typeof selected === "string") {
      setMeta({ outputFolder: selected });
    }
  };

  return (
    <div className="panel">
      <h3 className="panel-title">Package metadata</h3>
      <div className="grid-2">
        <div className="form-field">
          <label>Application name</label>
          <input
            value={pkg.metadata.applicationName}
            onChange={(e) => setMeta({ applicationName: e.target.value })}
          />
        </div>
        <div className="form-field">
          <label>Version</label>
          <input
            value={pkg.metadata.version}
            onChange={(e) => setMeta({ version: e.target.value })}
          />
        </div>
        <div className="form-field">
          <label>Publisher</label>
          <input
            value={pkg.metadata.publisher}
            onChange={(e) => setMeta({ publisher: e.target.value })}
          />
        </div>
        <div className="form-field">
          <label>Architecture</label>
          <select
            value={pkg.metadata.architecture}
            onChange={(e) =>
              setMeta({ architecture: e.target.value as Architecture })
            }
          >
            <option value="x86">x86</option>
            <option value="x64">x64</option>
            <option value="AnyCPU">AnyCPU</option>
          </select>
        </div>
        <div className="form-field">
          <label>Install behavior</label>
          <select
            value={pkg.metadata.installBehavior}
            onChange={(e) =>
              setMeta({ installBehavior: e.target.value as InstallBehavior })
            }
          >
            <option value="System">System</option>
            <option value="User">User</option>
          </select>
        </div>
        <div className="form-field">
          <label>Restart behavior</label>
          <select
            value={pkg.metadata.restartBehavior}
            onChange={(e) =>
              setMeta({ restartBehavior: e.target.value as RestartBehavior })
            }
          >
            <option value="None">None</option>
            <option value="Soft">Soft</option>
            <option value="Hard">Hard</option>
            <option value="BasedOnExitCode">BasedOnExitCode</option>
          </select>
        </div>
      </div>
      <div className="form-field">
        <label>Description</label>
        <textarea
          rows={3}
          value={pkg.metadata.description}
          onChange={(e) => setMeta({ description: e.target.value })}
        />
      </div>
      <div className="form-field">
        <label>Output folder</label>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <input
            style={{ flex: 1 }}
            value={pkg.metadata.outputFolder}
            onChange={(e) => setMeta({ outputFolder: e.target.value })}
            placeholder="C:\PSADT\Output"
          />
          <button type="button" className="btn" onClick={pickOutputFolder}>
            Browse
          </button>
        </div>
      </div>
      <div className="form-field">
        <label>Deployment folder name</label>
        <input
          value={pkg.buildSettings.deploymentFolderName}
          onChange={(e) =>
            updatePackage((p) => ({
              ...p,
              buildSettings: {
                ...p.buildSettings,
                deploymentFolderName: e.target.value,
              },
            }))
          }
        />
      </div>
    </div>
  );
}
