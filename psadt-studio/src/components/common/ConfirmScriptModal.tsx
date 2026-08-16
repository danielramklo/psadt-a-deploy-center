import { useApp } from "../../store/AppContext";
import { runPowerShell } from "../../services/tauriClient";

interface Props {
  title: string;
  onConfirm: () => void | Promise<unknown>;
  runScript?: boolean;
}

export function ConfirmScriptModal({ title, onConfirm, runScript }: Props) {
  const { pendingScript, setPendingScript, recordPowerShellResult, appendLog } =
    useApp();

  if (!pendingScript) return null;

  return (
    <div className="modal-backdrop">
      <div className="modal">
        <h3>{title}</h3>
        <p className="muted">
          Review the operation below. Nothing runs until you confirm.
        </p>
        <pre className="code-preview">{pendingScript}</pre>
        <div className="modal-actions">
          <button
            type="button"
            className="btn"
            onClick={() => setPendingScript(null)}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={async () => {
              const script = pendingScript;
              try {
                if (runScript && script) {
                  const result = await runPowerShell({
                    script,
                    confirmed: true,
                  });
                  recordPowerShellResult(title, result);
                } else {
                  await onConfirm();
                }
              } catch (err) {
                appendLog("error", String(err));
              } finally {
                setPendingScript(null);
              }
            }}
          >
            Confirm & Run
          </button>
        </div>
      </div>
    </div>
  );
}
