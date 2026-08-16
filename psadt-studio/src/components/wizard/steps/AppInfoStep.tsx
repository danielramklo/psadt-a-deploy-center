import { open } from "@tauri-apps/plugin-dialog";
import { useState } from "react";
import { useApp } from "../../../store/AppContext";
import { WizardFooter } from "../WizardFooter";
import type { Architecture } from "../../../types/package";
import { fetchOnlineDescription } from "../../../services/tauriClient";
import { logButtonClick, showToast } from "../../../utils/toast";

export function AppInfoStep() {
  const { pkg, updatePackage, goNext, goBack } = useApp();
  const [fetchingDesc, setFetchingDesc] = useState(false);

  const setMeta = (partial: Partial<typeof pkg.metadata>) => {
    updatePackage((p) => ({
      ...p,
      metadata: { ...p.metadata, ...partial },
      buildSettings: {
        ...p.buildSettings,
        deploymentFolderName: partial.applicationName
          ? `${partial.applicationName.replace(/[<>:"/\\|?*]/g, "_")}-Deployment`
          : p.buildSettings.deploymentFolderName,
      },
    }));
  };

  const fetchOnlineDescriptionClick = async () => {
    logButtonClick("Hämta produktbeskrivning");
    if (!pkg.metadata.applicationName.trim()) {
      showToast("Ange ett produktnamn först.", "info");
      return;
    }
    setFetchingDesc(true);
    showToast("Identifierar produkt och söker officiell källa…");
    try {
      const result = await fetchOnlineDescription(
        pkg.metadata.applicationName,
        pkg.metadata.publisher,
        pkg.metadata.version,
      );
      const shortText = result.shortDescription || result.description;
      updatePackage((p) => ({
        ...p,
        metadata: { ...p.metadata, description: shortText },
        descriptionSource: result.source,
        descriptionMeta: {
          shortDescription: shortText,
          longDescription: result.longDescription || undefined,
          sourceUrl: result.sourceUrl || undefined,
          sourceTitle: result.sourceTitle || undefined,
          verificationStatus: result.verificationStatus,
          matchedProductName: result.matchedProductName || undefined,
          matchedPublisher: result.matchedPublisher || undefined,
          fetchedAt: new Date().toISOString(),
        },
      }));
      if (!result.success || result.verificationStatus === "uncertain") {
        showToast(
          "Produkten kunde inte identifieras säkert. Kontrollera eller skriv beskrivningen manuellt.",
          "info",
        );
      } else {
        showToast(
          result.verificationStatus === "official"
            ? "Beskrivning hämtad från officiell källa."
            : "Beskrivning hämtad från betrodd tredjepartskälla.",
          "success",
        );
      }
    } catch (err) {
      showToast(String(err), "error");
    } finally {
      setFetchingDesc(false);
    }
  };

  const restoreFetchedDescription = () => {
    if (!pkg.descriptionMeta) return;
    setMeta({ description: pkg.descriptionMeta.shortDescription });
    showToast("Återställde senast hämtade beskrivning.", "info");
  };

  const verificationLabel = (status: string): string => {
    switch (status) {
      case "official":
        return "Verifierad mot officiell källa";
      case "trusted-third-party":
        return "Betrodd tredjepartskälla";
      case "manual":
        return "Manuellt angiven";
      default:
        return "Osäker identifiering – kontrollera manuellt";
    }
  };

  return (
    <div className="wizard-step">
      <h2>Appinformation</h2>
      <p className="lead">Kontrollera uppgifterna från MSI/EXE. Alla fält kan redigeras.</p>

      {pkg.msiMetadata && (
        <div className="info-banner">
          Data hämtad från <strong>{pkg.msiMetadata.fileName}</strong>
        </div>
      )}

      <div className="form-grid">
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
          <label>Publisher / Manufacturer</label>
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
        <div className="form-field span-2">
          <label>Produktbeskrivning</label>
          <textarea
            rows={3}
            value={pkg.metadata.description}
            onChange={(e) =>
              updatePackage((p) => ({
                ...p,
                metadata: { ...p.metadata, description: e.target.value },
                descriptionMeta: p.descriptionMeta
                  ? { ...p.descriptionMeta, verificationStatus: "manual" }
                  : p.descriptionMeta,
              }))
            }
          />
          {pkg.descriptionMeta && (
            <div className="desc-meta" style={{ marginTop: "0.35rem" }}>
              <span
                className={`da-badge ${
                  pkg.descriptionMeta.verificationStatus === "official"
                    ? "da-badge-manual"
                    : "da-badge-auto"
                }`}
              >
                {verificationLabel(pkg.descriptionMeta.verificationStatus)}
              </span>
              {pkg.descriptionMeta.sourceUrl && (
                <a
                  href={pkg.descriptionMeta.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="muted"
                  style={{ marginLeft: "0.5rem" }}
                >
                  {pkg.descriptionMeta.sourceTitle || pkg.descriptionMeta.sourceUrl}
                </a>
              )}
              {!pkg.descriptionMeta.sourceUrl && pkg.descriptionMeta.sourceTitle && (
                <span className="muted" style={{ marginLeft: "0.5rem" }}>
                  {pkg.descriptionMeta.sourceTitle}
                </span>
              )}
            </div>
          )}
          <div className="button-row" style={{ marginTop: "0.5rem", gap: "0.5rem" }}>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={fetchingDesc}
              onClick={() => void fetchOnlineDescriptionClick()}
            >
              {fetchingDesc ? "Hämtar…" : "Hämta produktbeskrivning"}
            </button>
            {pkg.descriptionMeta && (
              <button
                type="button"
                className="btn btn-ghost"
                disabled={fetchingDesc}
                onClick={restoreFetchedDescription}
              >
                Återställ hämtad
              </button>
            )}
          </div>
          {pkg.descriptionMeta?.longDescription && (
            <details style={{ marginTop: "0.5rem" }}>
              <summary className="muted">Lång beskrivning</summary>
              <p className="muted">{pkg.descriptionMeta.longDescription}</p>
            </details>
          )}
        </div>
        <div className="form-field span-2">
          <label>Output folder</label>
          <div className="input-row">
            <input
              value={pkg.metadata.outputFolder}
              onChange={(e) => setMeta({ outputFolder: e.target.value })}
              placeholder="C:\PSADT\Output"
            />
            <button
              type="button"
              className="btn btn-secondary"
              onClick={async () => {
                logButtonClick("Bläddra output");
                const dir = await open({ directory: true, multiple: false });
                if (dir && typeof dir === "string") {
                  setMeta({ outputFolder: dir });
                  showToast("Output-mapp vald.", "success");
                }
              }}
            >
              Bläddra
            </button>
          </div>
        </div>
      </div>

      {pkg.msiMetadata?.productCode && (
        <div className="found-box compact">
          <strong>ProductCode:</strong> <code>{pkg.msiMetadata.productCode}</code>
        </div>
      )}

      <WizardFooter
        step="appInfo"
        onBack={goBack}
        onNext={goNext}
        nextDisabled={!pkg.metadata.applicationName.trim()}
      />
    </div>
  );
}
