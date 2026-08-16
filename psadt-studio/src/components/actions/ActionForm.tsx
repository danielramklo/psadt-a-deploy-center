import type { PackageAction } from "../../types/actions";
import type { SourceFile } from "../../types/package";

interface Props {
  action: PackageAction;
  sourceFiles: SourceFile[];
  onChange: (action: PackageAction) => void;
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="form-field">
      <label>{label}</label>
      {children}
    </div>
  );
}

export function ActionForm({ action, sourceFiles, onChange }: Props) {
  const patch = <T extends PackageAction>(partial: Partial<T>) =>
    onChange({ ...action, ...partial } as PackageAction);

  const fileOptions = sourceFiles.map((f) => f.fileName);

  return (
    <div>
      <Field label="Label">
        <input
          value={action.label}
          onChange={(e) => patch({ label: e.target.value })}
        />
      </Field>
      <Field label="Enabled">
        <select
          value={action.enabled ? "yes" : "no"}
          onChange={(e) => patch({ enabled: e.target.value === "yes" })}
        >
          <option value="yes">Yes</option>
          <option value="no">No</option>
        </select>
      </Field>

      {action.type === "installMsi" && (
        <>
          <Field label="MSI file (in Files folder)">
            <input
              list="source-files"
              value={action.fileName}
              onChange={(e) => patch({ fileName: e.target.value })}
            />
          </Field>
          <Field label="Product code">
            <input
              value={action.productCode}
              onChange={(e) => patch({ productCode: e.target.value })}
              placeholder="{GUID}"
            />
          </Field>
          <Field label="Additional parameters">
            <input
              value={action.additionalParameters}
              onChange={(e) => patch({ additionalParameters: e.target.value })}
            />
          </Field>
        </>
      )}

      {action.type === "installExe" && (
        <>
          <Field label="EXE file (in Files folder)">
            <input
              list="source-files"
              value={action.fileName}
              onChange={(e) => patch({ fileName: e.target.value })}
            />
          </Field>
          <Field label="Silent arguments">
            <input
              value={action.silentArguments}
              onChange={(e) => patch({ silentArguments: e.target.value })}
            />
          </Field>
        </>
      )}

      {action.type === "setRegistry" && (
        <>
          <Field label="Registry key">
            <input
              value={action.key}
              onChange={(e) => patch({ key: e.target.value })}
            />
          </Field>
          <Field label="Value name">
            <input
              value={action.name}
              onChange={(e) => patch({ name: e.target.value })}
            />
          </Field>
          <Field label="Value">
            <input
              value={action.value}
              onChange={(e) => patch({ value: e.target.value })}
            />
          </Field>
          <Field label="Type">
            <select
              value={action.valueType}
              onChange={(e) =>
                patch({
                  valueType: e.target.value as typeof action.valueType,
                })
              }
            >
              <option value="String">String</option>
              <option value="DWord">DWord</option>
              <option value="ExpandString">ExpandString</option>
            </select>
          </Field>
        </>
      )}

      {action.type === "copyFile" && (
        <>
          <Field label="Source file name">
            <input
              list="source-files"
              value={action.sourceFileName}
              onChange={(e) => patch({ sourceFileName: e.target.value })}
            />
          </Field>
          <Field label="Destination path">
            <input
              value={action.destinationPath}
              onChange={(e) => patch({ destinationPath: e.target.value })}
            />
          </Field>
        </>
      )}

      {action.type === "customPowerShell" && (
        <Field label="PowerShell (ADT v4)">
          <textarea
            rows={8}
            value={action.code}
            onChange={(e) => patch({ code: e.target.value })}
          />
        </Field>
      )}

      {!["installMsi", "installExe", "setRegistry", "copyFile", "customPowerShell"].includes(
        action.type,
      ) && (
        <p className="muted">
          Extended fields for <strong>{action.type}</strong> are available in
          upcoming builds. Use Custom PowerShell for advanced steps.
        </p>
      )}

      <datalist id="source-files">
        {fileOptions.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
    </div>
  );
}
