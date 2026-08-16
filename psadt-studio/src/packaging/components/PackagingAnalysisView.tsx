import { useMemo, useState } from "react";
import type {
  PackagingAnalysis,
  PackagingInput,
  PackagingWarning,
} from "../../types/packagingAnalysis";
import { generateAdvancedInvokeScript } from "../../core/packaging/scriptGenerator";
import { generateDetectionScript } from "../../core/packaging/detectionScript";
import { buildPackagingReportMarkdown } from "../../core/packaging/report";
import { silentSourceBadgeClass } from "../../core/packaging/silentSourceValidation";
import { detectionTypeLabel } from "../../core/packaging/detectionScript";
import { exitBehaviorLabel } from "../../core/packaging/exitCodes";
import { showToast } from "../../utils/toast";

type Tab = "analysis" | "psadt" | "intune" | "sccm" | "detection" | "report";

const TABS: { id: Tab; label: string }[] = [
  { id: "analysis", label: "Analys" },
  { id: "psadt", label: "PSADT-script" },
  { id: "intune", label: "Intune" },
  { id: "sccm", label: "SCCM" },
  { id: "detection", label: "Detection" },
  { id: "report", label: "Rapport" },
];

function severityClass(s: PackagingWarning["severity"]): string {
  return `pkg-warning ${s}`;
}

async function copy(text: string, label: string) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(`${label} kopierad`, "success");
  } catch {
    showToast("Kunde inte kopiera till urklipp", "warn");
  }
}

export function PackagingAnalysisView({
  input,
  analysis,
}: {
  input: PackagingInput;
  analysis: PackagingAnalysis;
}) {
  const [tab, setTab] = useState<Tab>("analysis");

  const psadtScript = useMemo(
    () => generateAdvancedInvokeScript(input, analysis),
    [input, analysis],
  );
  const detectionScript = useMemo(
    () =>
      generateDetectionScript({
        appName: analysis.appName,
        installFolder:
          input.installFolderHint?.trim() || "$env:ProgramFiles\\" + analysis.appName,
      }),
    [input, analysis],
  );
  const reportMd = useMemo(
    () => buildPackagingReportMarkdown(input, analysis),
    [input, analysis],
  );

  return (
    <div className="pkg-analysis">
      <div className="pkg-tabs">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`pkg-tab ${tab === t.id ? "active" : ""}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "analysis" && (
        <div className="pkg-analysis-body">
          <div className="pkg-source-card">
            <div className="pkg-source-head">
              <strong>Tyst installation</strong>
              <span className={silentSourceBadgeClass(analysis.silentSource.confidence)}>
                {analysis.silentSource.statusLabel}
              </span>
            </div>
            <p className="mono">{analysis.silentSource.silentSwitch || "(okänd switch)"}</p>
            <p className="muted small">{analysis.silentSource.notes}</p>
            <p className="muted small">Källa: {analysis.silentSource.source}</p>
          </div>

          <h4>Varningar & risker</h4>
          {analysis.warnings.length === 0 ? (
            <p className="muted">Inga särskilda risker upptäckta.</p>
          ) : (
            <ul className="pkg-warning-list">
              {analysis.warnings.map((w) => (
                <li key={w.id} className={severityClass(w.severity)}>
                  <strong>{w.title}</strong>
                  <p>{w.detail}</p>
                  {w.recommendation && (
                    <p className="pkg-warning-rec">→ {w.recommendation}</p>
                  )}
                </li>
              ))}
            </ul>
          )}

          <h4>Detection</h4>
          <ul className="pkg-detection-list">
            {analysis.detectionRules.map((r) => (
              <li key={r.id}>
                <span className="badge">{detectionTypeLabel(r.type)}</span>
                <span className="mono">{r.value}</span>
                {r.mustVerifyAfterTest && (
                  <span className="pkg-verify-flag">verifiera efter test</span>
                )}
              </li>
            ))}
          </ul>

          {analysis.preInstallSteps.length > 0 && (
            <>
              <h4>Pre-Install steg</h4>
              <ul className="pkg-step-list">
                {analysis.preInstallSteps.map((s) => (
                  <li key={s.id}>{s.description}</li>
                ))}
              </ul>
            </>
          )}

          <h4>Exit codes</h4>
          <table className="pkg-exit-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Betydelse</th>
                <th>Intune</th>
                <th>SCCM</th>
              </tr>
            </thead>
            <tbody>
              {analysis.exitCodes.map((e) => (
                <tr key={e.code}>
                  <td className="mono">{e.code}</td>
                  <td>{e.meaning}</td>
                  <td>{exitBehaviorLabel(e.intuneBehavior)}</td>
                  <td>{exitBehaviorLabel(e.sccmBehavior)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <h4>Källhänvisningar</h4>
          <ul className="pkg-source-list">
            {analysis.sourceReferences.map((s) => (
              <li key={s.id}>
                <span className={silentSourceBadgeClass(s.confidence)}>{s.label}</span>
                <span className="muted small"> {s.detail}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === "psadt" && (
        <CodePanel
          title="Invoke-AppDeployToolkit.ps1 (PSADT v4.1.x)"
          code={psadtScript}
          onCopy={() => void copy(psadtScript, "PSADT-script")}
        />
      )}

      {tab === "intune" && analysis.intuneInstructions && (
        <IntunePanel analysis={analysis} />
      )}
      {tab === "intune" && !analysis.intuneInstructions && (
        <p className="muted">Intune är inte vald som plattform.</p>
      )}

      {tab === "sccm" && analysis.sccmInstructions && <SccmPanel analysis={analysis} />}
      {tab === "sccm" && !analysis.sccmInstructions && (
        <p className="muted">SCCM är inte vald som plattform.</p>
      )}

      {tab === "detection" && (
        <CodePanel
          title="Detect-Application.ps1"
          code={detectionScript}
          onCopy={() => void copy(detectionScript, "Detection-script")}
        />
      )}

      {tab === "report" && (
        <CodePanel
          title="Paketeringsrapport (Markdown)"
          code={reportMd}
          onCopy={() => void copy(reportMd, "Rapport")}
        />
      )}
    </div>
  );
}

function CodePanel({
  title,
  code,
  onCopy,
}: {
  title: string;
  code: string;
  onCopy: () => void;
}) {
  return (
    <div className="pkg-code-panel">
      <div className="pkg-code-head">
        <strong>{title}</strong>
        <button type="button" className="btn small" onClick={onCopy}>
          Kopiera
        </button>
      </div>
      <pre className="pkg-code">{code}</pre>
    </div>
  );
}

function IntunePanel({ analysis }: { analysis: PackagingAnalysis }) {
  const it = analysis.intuneInstructions!;
  return (
    <div className="pkg-deploy-panel">
      <h4>Intune Win32 app</h4>
      <dl className="pkg-dl">
        <dt>App type</dt><dd>{it.appType}</dd>
        <dt>Install behavior</dt><dd>{it.installBehavior}</dd>
        <dt>Restart behavior</dt><dd>{it.restartBehavior}</dd>
        <dt>OS</dt><dd>{it.operatingSystem}</dd>
        <dt>Arkitektur</dt><dd>{it.architecture}</dd>
      </dl>
      <label className="pkg-cmd-label">Install command</label>
      <pre className="pkg-code small">{it.installCommand}</pre>
      <label className="pkg-cmd-label">Uninstall command</label>
      <pre className="pkg-code small">{it.uninstallCommand}</pre>
      <h5>Notes</h5>
      <ul className="pkg-note-list">
        {it.notes.map((n, i) => (
          <li key={i}>{n}</li>
        ))}
      </ul>
    </div>
  );
}

function SccmPanel({ analysis }: { analysis: PackagingAnalysis }) {
  const sc = analysis.sccmInstructions!;
  return (
    <div className="pkg-deploy-panel">
      <h4>SCCM / MECM Application</h4>
      <dl className="pkg-dl">
        <dt>Deployment type</dt><dd>{sc.deploymentType}</dd>
        <dt>Installation behavior</dt><dd>{sc.installationBehavior}</dd>
        <dt>Logon requirement</dt><dd>{sc.logonRequirement}</dd>
        <dt>Program visibility</dt><dd>{sc.programVisibility}</dd>
        <dt>Max run time</dt><dd>{sc.maxRunTimeMinutes} min</dd>
        <dt>Rekommendation</dt>
        <dd>
          {sc.recommendedCollection}, {sc.recommendedPurpose}
        </dd>
      </dl>
      <label className="pkg-cmd-label">Install command</label>
      <pre className="pkg-code small">{sc.installCommand}</pre>
      <label className="pkg-cmd-label">Uninstall command</label>
      <pre className="pkg-code small">{sc.uninstallCommand}</pre>
      <h5>Detection</h5>
      <ul className="pkg-note-list">
        {sc.detectionMethods.map((m, i) => (
          <li key={i}>{m}</li>
        ))}
      </ul>
      <h5>Notes</h5>
      <ul className="pkg-note-list">
        {sc.notes.map((n, i) => (
          <li key={i}>{n}</li>
        ))}
      </ul>
    </div>
  );
}
