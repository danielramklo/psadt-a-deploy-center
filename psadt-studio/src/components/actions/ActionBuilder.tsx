import { useState } from "react";
import { ACTION_DEFINITIONS, type ActionPhase, type ActionType } from "../../types/actions";
import type { PackageAction } from "../../types/actions";
import type { SourceFile } from "../../types/package";
import { createAction } from "../../core/packageFactory";
import { generateActionCode } from "../../core/codeGenerator";
import { ActionForm } from "./ActionForm";

interface Props {
  phase: ActionPhase;
  actions: PackageAction[];
  sourceFiles: SourceFile[];
  onChange: (actions: PackageAction[]) => void;
}

const MVP_TYPES: ActionType[] = [
  "installMsi",
  "installExe",
  "setRegistry",
  "copyFile",
  "customPowerShell",
];

export function ActionBuilder({ phase, actions, sourceFiles, onChange }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(
    actions[0]?.id ?? null,
  );

  const selected = actions.find((a) => a.id === selectedId) ?? actions[0];

  const addAction = (type: ActionType) => {
    const next = [...actions, createAction(type)];
    onChange(next);
    setSelectedId(next[next.length - 1].id);
  };

  const updateSelected = (action: PackageAction) => {
    onChange(actions.map((a) => (a.id === action.id ? action : a)));
  };

  const removeSelected = () => {
    if (!selected) return;
    const next = actions.filter((a) => a.id !== selected.id);
    onChange(next);
    setSelectedId(next[0]?.id ?? null);
  };

  const available = ACTION_DEFINITIONS.filter(
    (d) =>
      MVP_TYPES.includes(d.type) &&
      (d.phase === "both" || d.phase === phase),
  );

  return (
    <div className="action-layout">
      <div>
        <div style={{ display: "flex", gap: "0.5rem", marginBottom: "0.5rem", flexWrap: "wrap" }}>
          {available.map((def) => (
            <button
              key={def.type}
              type="button"
              className="btn"
              onClick={() => addAction(def.type)}
            >
              + {def.label}
            </button>
          ))}
        </div>
        <div className="action-list">
          {actions.length === 0 && (
            <p className="muted" style={{ padding: "0.75rem" }}>
              No actions yet. Add MSI, EXE, registry, or file copy steps.
            </p>
          )}
          {actions.map((action) => (
            <button
              key={action.id}
              type="button"
              className={`action-list-item ${selected?.id === action.id ? "active" : ""} ${!action.enabled ? "disabled-item" : ""}`}
              onClick={() => setSelectedId(action.id)}
            >
              <span>{action.label}</span>
              <span className="badge">{action.type}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="panel">
        {selected ? (
          <>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 className="panel-title">Edit action</h3>
              <button type="button" className="btn btn-danger" onClick={removeSelected}>
                Remove
              </button>
            </div>
            <ActionForm
              action={selected}
              sourceFiles={sourceFiles}
              onChange={updateSelected}
            />
            <h4 className="panel-title" style={{ marginTop: "1rem" }}>
              Generated PSADT v4 snippet
            </h4>
            <pre className="code-preview">{generateActionCode(selected, phase)}</pre>
          </>
        ) : (
          <p className="muted">Select or add an action to configure it.</p>
        )}
      </div>
    </div>
  );
}
