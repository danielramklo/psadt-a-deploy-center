import { open } from "@tauri-apps/plugin-dialog";
import type {
  DeploymentPlatform,
  InstallContext,
  InstallScope,
} from "../../types/packagingAnalysis";
import type { usePackagingState } from "../usePackagingState";
import { showToast } from "../../utils/toast";

type State = ReturnType<typeof usePackagingState>;

const CONTEXT_OPTIONS: { value: InstallContext; label: string; hint: string }[] = [
  { value: "auto", label: "Auto / Analysera", hint: "Låt appen rekommendera" },
  { value: "system", label: "SYSTEM", hint: "Kör som LocalSystem" },
  { value: "user", label: "User", hint: "Kör i användarens kontext" },
];

const SCOPE_OPTIONS: { value: InstallScope; label: string; hint: string }[] = [
  { value: "auto", label: "Auto / Analysera", hint: "Låt appen rekommendera" },
  { value: "machine", label: "Per-machine", hint: "Program Files / ProgramData" },
  { value: "user", label: "Per-user", hint: "AppData / LocalAppData" },
];

const PLATFORM_OPTIONS: { value: DeploymentPlatform; label: string }[] = [
  { value: "both", label: "Intune + SCCM" },
  { value: "intune", label: "Intune" },
  { value: "sccm", label: "SCCM / MECM" },
];

export function PackagingInputForm({ state }: { state: State }) {
  const { input, patch, setInstaller, addFiles, removeFile } = state;

  const pickInstaller = async () => {
    const selected = await open({
      multiple: false,
      filters: [{ name: "Installer", extensions: ["exe", "msi", "msp", "msix", "appx", "ps1"] }],
    });
    if (selected && typeof selected === "string") {
      setInstaller(selected);
      showToast(`Installationsfil vald: ${selected.split(/[\\/]/).pop()}`, "success");
    }
  };

  const pickFiles = async (kind: "license" | "additional") => {
    const selected = await open({ multiple: true });
    if (!selected) return;
    const paths = Array.isArray(selected) ? selected : [selected];
    addFiles(kind, paths as string[]);
  };

  return (
    <div className="pkg-form">
      <section className="pkg-step-card">
        <div className="pkg-step-head">
          <span className="pkg-step-num">1</span>
          <h3>Program</h3>
        </div>
        <div className="form-grid">
          <label className="form-field">
            <span>Programnamn</span>
            <input
              value={input.appName}
              onChange={(e) => patch({ appName: e.target.value })}
              placeholder="Monitor ERP Windows Client"
            />
          </label>
          <label className="form-field">
            <span>Tillverkare</span>
            <input
              value={input.vendor ?? ""}
              onChange={(e) => patch({ vendor: e.target.value })}
              placeholder="Monitor ERP System AB"
            />
          </label>
          <label className="form-field">
            <span>Version</span>
            <input
              value={input.version ?? ""}
              onChange={(e) => patch({ version: e.target.value })}
              placeholder="t.ex. 2024.1"
            />
          </label>
          <label className="form-field">
            <span>Företagsnamn (för staging/registry)</span>
            <input
              value={input.companyName ?? ""}
              onChange={(e) => patch({ companyName: e.target.value })}
              placeholder="CompanyName"
            />
          </label>
        </div>
      </section>

      <section className="pkg-step-card">
        <div className="pkg-step-head">
          <span className="pkg-step-num">2</span>
          <h3>Installationsfil</h3>
        </div>
        <div className="pkg-installer-row">
          <button type="button" className="btn btn-secondary" onClick={() => void pickInstaller()}>
            Välj installationsfil…
          </button>
          <span className="mono">
            {input.installerFileName || "Ingen fil vald"}
            {input.installerType !== "unknown" && (
              <span className="badge" style={{ marginLeft: 8 }}>
                {input.installerType.toUpperCase()}
              </span>
            )}
          </span>
        </div>
        <label className="form-field" style={{ marginTop: "0.75rem" }}>
          <span>Installationsmapp (om känd)</span>
          <input
            value={input.installFolderHint ?? ""}
            onChange={(e) => patch({ installFolderHint: e.target.value })}
            placeholder="$env:ProgramFiles\Monitor ERP Client"
          />
        </label>
      </section>

      <section className="pkg-step-card">
        <div className="pkg-step-head">
          <span className="pkg-step-num">3</span>
          <h3>Filer & licens</h3>
        </div>
        <div className="pkg-file-group">
          <div className="pkg-file-head">
            <strong>Licensfil / certifikat</strong>
            <button type="button" className="btn small" onClick={() => void pickFiles("license")}>
              + Lägg till
            </button>
          </div>
          <FileList
            files={input.licenseFiles ?? []}
            onRemove={(i) => removeFile("license", i)}
            empty="Ingen licensfil tillagd"
          />
        </div>
        <div className="pkg-file-group">
          <div className="pkg-file-head">
            <strong>Övriga filer (config, transform, script)</strong>
            <button type="button" className="btn small" onClick={() => void pickFiles("additional")}>
              + Lägg till
            </button>
          </div>
          <FileList
            files={input.additionalFiles ?? []}
            onRemove={(i) => removeFile("additional", i)}
            empty="Inga övriga filer"
          />
        </div>
        <label className="pkg-check">
          <input
            type="checkbox"
            checked={input.stageFilesLocally !== false}
            onChange={(e) => patch({ stageFilesLocally: e.target.checked })}
          />
          <span>
            Stagea filer lokalt till <code>C:\ProgramData\…</code> (rekommenderas för SYSTEM-deploy,
            undviker UNC-problem)
          </span>
        </label>
      </section>

      <section className="pkg-step-card">
        <div className="pkg-step-head">
          <span className="pkg-step-num">4</span>
          <h3>Miljö & deployment</h3>
        </div>
        <div className="form-grid">
          <label className="form-field">
            <span>Serveradress / miljöparameter</span>
            <input
              value={input.serverAddress ?? ""}
              onChange={(e) => patch({ serverAddress: e.target.value })}
              placeholder="almab-11.axel-larsson.se"
            />
          </label>
          <label className="form-field">
            <span>Dokumentations-URL</span>
            <input
              value={input.documentationUrl ?? ""}
              onChange={(e) => patch({ documentationUrl: e.target.value })}
              placeholder="https://…"
            />
          </label>
        </div>

        <div className="pkg-segment-group">
          <span className="pkg-segment-label">Körkontext</span>
          <div className="pkg-segments">
            {CONTEXT_OPTIONS.map((o) => (
              <button
                key={o.value}
                type="button"
                className={`pkg-segment ${input.installContext === o.value ? "active" : ""}`}
                onClick={() => patch({ installContext: o.value })}
                title={o.hint}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>

        <div className="pkg-segment-group">
          <span className="pkg-segment-label">Installationsmål</span>
          <div className="pkg-segments">
            {SCOPE_OPTIONS.map((o) => (
              <button
                key={o.value}
                type="button"
                className={`pkg-segment ${input.installScope === o.value ? "active" : ""}`}
                onClick={() => patch({ installScope: o.value })}
                title={o.hint}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>

        <div className="pkg-segment-group">
          <span className="pkg-segment-label">Plattform</span>
          <div className="pkg-segments">
            {PLATFORM_OPTIONS.map((o) => (
              <button
                key={o.value}
                type="button"
                className={`pkg-segment ${input.deploymentPlatform === o.value ? "active" : ""}`}
                onClick={() => patch({ deploymentPlatform: o.value })}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>

        <label className="form-field" style={{ marginTop: "0.75rem" }}>
          <span>Installationsinstruktioner från användaren</span>
          <textarea
            rows={3}
            value={input.userInstructions ?? ""}
            onChange={(e) => patch({ userInstructions: e.target.value })}
            placeholder="Klistra in installationsanteckningar, parametrar eller krav…"
          />
        </label>
      </section>
    </div>
  );
}

function FileList({
  files,
  onRemove,
  empty,
}: {
  files: { fileName: string }[];
  onRemove: (index: number) => void;
  empty: string;
}) {
  if (files.length === 0) {
    return <p className="muted small">{empty}</p>;
  }
  return (
    <ul className="pkg-file-list">
      {files.map((f, i) => (
        <li key={`${f.fileName}-${i}`}>
          <span className="mono">{f.fileName}</span>
          <button type="button" className="btn-ghost small" onClick={() => onRemove(i)}>
            Ta bort
          </button>
        </li>
      ))}
    </ul>
  );
}
