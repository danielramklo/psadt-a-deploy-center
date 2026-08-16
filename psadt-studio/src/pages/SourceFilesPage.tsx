import { useCallback, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { useApp } from "../store/AppContext";
import { createSourceFile, inferSourceFileKind } from "../core/packageFactory";

export function SourceFilesPage() {
  const { pkg, updatePackage } = useApp();
  const [dragActive, setDragActive] = useState(false);

  const addPaths = useCallback(
    (paths: string[]) => {
      if (!pkg) return;
      const newFiles = paths.map((path) => {
        const fileName = path.split(/[/\\]/).pop() ?? path;
        return createSourceFile(path, fileName);
      });
      updatePackage((p) => ({
        ...p,
        sourceFiles: [...p.sourceFiles, ...newFiles],
      }));
    },
    [pkg, updatePackage],
  );

  const browseFiles = async () => {
    const selected = await open({ multiple: true });
    if (!selected) return;
    const paths = Array.isArray(selected) ? selected : [selected];
    addPaths(paths);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const paths: string[] = [];
    if (e.dataTransfer.files.length > 0) {
      for (let i = 0; i < e.dataTransfer.files.length; i++) {
        const file = e.dataTransfer.files[i];
        const tauriPath = (file as File & { path?: string }).path;
        if (tauriPath) paths.push(tauriPath);
      }
    }
    if (paths.length) addPaths(paths);
  };

  if (!pkg) return null;

  return (
    <div>
      <div
        className={`drop-zone ${dragActive ? "active" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={onDrop}
      >
        <p>Drag and drop MSI, EXE, MSIX, MSP, PS1, REG, CMD, BAT, ZIP, or folders</p>
        <button type="button" className="btn btn-primary" onClick={browseFiles}>
          Browse files
        </button>
      </div>

      <div className="panel" style={{ marginTop: "1rem" }}>
        <h3 className="panel-title">Imported source files</h3>
        {pkg.sourceFiles.length === 0 ? (
          <p className="muted">No files imported yet.</p>
        ) : (
          <table className="file-table">
            <thead>
              <tr>
                <th>File</th>
                <th>Type</th>
                <th>Product code</th>
                <th>Silent switches</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {pkg.sourceFiles.map((file) => (
                <tr key={file.id}>
                  <td>
                    <div>{file.fileName}</div>
                    <div className="muted" style={{ fontSize: "0.75rem" }}>
                      {file.path}
                    </div>
                  </td>
                  <td>
                    <span className="badge">{file.kind}</span>
                  </td>
                  <td>
                    {file.kind === "msi" ? (
                      <input
                        value={file.productCode ?? ""}
                        placeholder="{GUID}"
                        onChange={(e) =>
                          updatePackage((p) => ({
                            ...p,
                            sourceFiles: p.sourceFiles.map((f) =>
                              f.id === file.id
                                ? { ...f, productCode: e.target.value }
                                : f,
                            ),
                          }))
                        }
                      />
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>
                    {file.kind === "exe" || file.kind === "msi" ? (
                      <input
                        value={file.silentSwitches ?? ""}
                        onChange={(e) =>
                          updatePackage((p) => ({
                            ...p,
                            sourceFiles: p.sourceFiles.map((f) =>
                              f.id === file.id
                                ? { ...f, silentSwitches: e.target.value }
                                : f,
                            ),
                          }))
                        }
                      />
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() =>
                        updatePackage((p) => ({
                          ...p,
                          sourceFiles: p.sourceFiles.filter((f) => f.id !== file.id),
                        }))
                      }
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="muted" style={{ marginTop: "0.75rem" }}>
          Files are copied to the PSADT <code>Files\</code> folder on export. Kind is inferred
          as <strong>{inferSourceFileKind("example.msi")}</strong> from extension.
        </p>
      </div>
    </div>
  );
}
