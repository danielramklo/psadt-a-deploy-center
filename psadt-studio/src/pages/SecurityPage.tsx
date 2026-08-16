import { useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import {
  analyzeExecutableSignature,
  readAsrEvents,
  type ExeSignatureInfo,
} from "../services/tauriClient";
import {
  assessExecutable,
  asrRiskLabel,
  type ExecutableSecurityAssessment,
} from "../core/security/exeSecurity";
import {
  ASR_EVENT_QUERY,
  parseAsrEvents,
  type AsrDiagnosticsResult,
} from "../core/security/asrDiagnostics";
import { showToast } from "../utils/toast";

function riskClass(level: string): string {
  return level === "high"
    ? "sec-risk-high"
    : level === "medium"
      ? "sec-risk-medium"
      : level === "low"
        ? "sec-risk-low"
        : "sec-risk-unknown";
}

export function SecurityPage() {
  const [assessments, setAssessments] = useState<ExecutableSecurityAssessment[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [logText, setLogText] = useState("");
  const [diag, setDiag] = useState<AsrDiagnosticsResult | null>(null);
  const [readingEvents, setReadingEvents] = useState(false);

  const analyzeFiles = async () => {
    const selected = await open({
      multiple: true,
      filters: [{ name: "Körbara filer", extensions: ["exe", "dll", "msi", "ps1"] }],
    });
    if (!selected) return;
    const paths = Array.isArray(selected) ? selected : [selected];
    setAnalyzing(true);
    try {
      const results: ExecutableSecurityAssessment[] = [];
      for (const p of paths) {
        const info: ExeSignatureInfo = await analyzeExecutableSignature(p);
        results.push(assessExecutable(info));
      }
      setAssessments((prev) => [...results, ...prev]);
      showToast(`${results.length} fil(er) analyserade.`, "success");
    } catch (err) {
      showToast(String(err), "error");
    } finally {
      setAnalyzing(false);
    }
  };

  const readEvents = async () => {
    setReadingEvents(true);
    try {
      const res = await readAsrEvents();
      if (res.available && res.text.trim()) {
        setLogText(res.text);
        setDiag(parseAsrEvents(res.text));
        showToast("ASR-händelser inlästa.", "success");
      } else {
        showToast(
          res.error || "Kunde inte läsa Defender-loggen. Klistra in manuellt.",
          "info",
        );
      }
    } catch (err) {
      showToast(String(err), "error");
    } finally {
      setReadingEvents(false);
    }
  };

  const analyzeLog = () => {
    setDiag(parseAsrEvents(logText));
  };

  const copyQuery = async () => {
    try {
      await navigator.clipboard.writeText(ASR_EVENT_QUERY);
      showToast("Kommando kopierat.", "success");
    } catch {
      showToast("Kunde inte kopiera.", "error");
    }
  };

  return (
    <div className="security-page">
      <div className="panel">
        <h3 className="panel-title">Signatur & ASR-risk för körbara filer</h3>
        <p className="muted">
          Analysera PSADT Studios egna binärer eller filer i ett exporterat paket. Statusen är
          informativ och ärlig: en signerad fil är inte garanterat godkänd av Defender/ASR.
        </p>
        <div className="button-row">
          <button
            type="button"
            className="btn btn-primary"
            disabled={analyzing}
            onClick={() => void analyzeFiles()}
          >
            {analyzing ? "Analyserar…" : "Analysera körbara filer…"}
          </button>
          {assessments.length > 0 && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setAssessments([])}
            >
              Rensa
            </button>
          )}
        </div>

        {assessments.length > 0 && (
          <div className="sec-list">
            {assessments.map((a, i) => (
              <div key={`${a.info.filePath}-${i}`} className="sec-item">
                <div className="sec-item-head">
                  <strong>{a.info.fileName || a.info.filePath}</strong>
                  <span className={`sec-badge ${riskClass(a.asrRisk)}`}>
                    ASR-risk: {asrRiskLabel(a.asrRisk)}
                  </span>
                </div>
                <dl className="sec-dl">
                  <dt>Filtyp</dt>
                  <dd>{a.info.fileType || "—"}</dd>
                  <dt>Digital signatur</dt>
                  <dd>{a.info.signed ? "Giltig" : `Saknas (${a.info.signatureStatus})`}</dd>
                  <dt>Publisher</dt>
                  <dd>{a.info.publisher || "—"}</dd>
                  <dt>SHA-256</dt>
                  <dd className="sec-hash">{a.info.sha256 || "—"}</dd>
                  <dt>Skapad av PSADT Studio</dt>
                  <dd>{a.createdByStudio ? "Ja" : "Nej"}</dd>
                  <dt>Orsak</dt>
                  <dd>{a.reason}</dd>
                </dl>
                {a.info.error && <p className="sec-err">{a.info.error}</p>}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="panel">
        <h3 className="panel-title">ASR-diagnostik</h3>
        <p className="muted">
          Hämta information om de senaste ASR-blockeringarna. PSADT Studio föreslår endast lösning –
          appen ändrar aldrig Defender- eller Intune-policy själv.
        </p>
        <label className="da-label">Kör i PowerShell (admin) eller läs in nedan</label>
        <pre className="da-code-view">{ASR_EVENT_QUERY}</pre>
        <div className="button-row">
          <button type="button" className="btn btn-secondary" onClick={() => void copyQuery()}>
            Kopiera kommando
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={readingEvents}
            onClick={() => void readEvents()}
          >
            {readingEvents ? "Läser…" : "Läs senaste ASR-händelser"}
          </button>
        </div>

        <label className="da-label" style={{ marginTop: "0.75rem" }}>
          Klistra in loggutdata (Get-WinEvent / Format-List) eller välj exporterad logg
        </label>
        <textarea
          className="da-code-edit"
          rows={8}
          spellCheck={false}
          value={logText}
          onChange={(e) => setLogText(e.target.value)}
          placeholder="TimeCreated : ...\nId : 1121\nMessage : ... ID: 01443614-cd74-433a-b99e-2ecdc07bfc25 ... Path: C:\\...\\App.exe"
        />
        <div className="button-row">
          <button type="button" className="btn btn-primary" onClick={analyzeLog}>
            Analysera logg
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={async () => {
              const f = await open({
                multiple: false,
                filters: [{ name: "Logg", extensions: ["txt", "log", "csv"] }],
              });
              if (f && typeof f === "string") {
                const { readTextFile } = await import("../services/tauriClient");
                const text = await readTextFile(f);
                setLogText(text);
                setDiag(parseAsrEvents(text));
              }
            }}
          >
            Välj loggfil…
          </button>
        </div>

        {diag && (
          <div className="sec-diag">
            <p className="muted">{diag.message}</p>
            {diag.findings.map((f, i) => (
              <div key={i} className="sec-item">
                <div className="sec-item-head">
                  <strong>{f.fileName || "Okänd fil"}</strong>
                  <span className={`sec-badge ${f.action === "blocked" ? "sec-risk-high" : "sec-risk-medium"}`}>
                    {f.action === "blocked" ? "Blockerad" : f.action === "audited" ? "Auditerad" : "Varnad"}
                  </span>
                </div>
                <dl className="sec-dl">
                  <dt>ASR-regel</dt>
                  <dd>{f.ruleName}</dd>
                  <dt>Regel-GUID</dt>
                  <dd className="sec-hash">{f.ruleGuid}</dd>
                  <dt>Blockerad sökväg</dt>
                  <dd className="sec-hash">{f.blockedPath || "—"}</dd>
                  <dt>Skapad av PSADT Studio</dt>
                  <dd>{f.createdByStudio ? "Ja (sannolikt)" : "Nej / okänt"}</dd>
                  <dt>Förslag</dt>
                  <dd>{f.suggestion}</dd>
                </dl>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="panel">
        <h3 className="panel-title">Företagsdistribution med Microsoft Defender ASR</h3>
        <p>
          Om organisationen använder Microsoft Defender Attack Surface Reduction kan nya eller
          osignerade .exe-filer blockeras även om de är legitima. Kodsignera egna exporterade
          körbara filer och verifiera eventuella blockeringar i Defender-loggen. Lägg inte breda
          undantag för hela mappar om ett smalare per-rule-undantag för en specifik fil räcker.
        </p>
        <h4>Rekommenderad hantering vid ASR-blockering</h4>
        <ol className="sec-steps">
          <li>Identifiera exakt ASR-regel och blockerad fil.</li>
          <li>Kontrollera digital signatur och SHA-256.</li>
          <li>Signera egna binärer i releaseflödet.</li>
          <li>Undvik onödiga wrapper-EXE-filer.</li>
          <li>
            Om undantag krävs: använd helst per-rule exclusion för exakt fil, inte generell sökväg.
          </li>
        </ol>
        <div className="sec-note">
          PSADT Studio lägger aldrig till Defender- eller ASR-undantag automatiskt och stänger aldrig
          av realtidsskyddet. Exporterade paket innehåller aldrig <code>Add-MpPreference</code> eller
          <code> Set-MpPreference</code>.
        </div>
      </div>
    </div>
  );
}
