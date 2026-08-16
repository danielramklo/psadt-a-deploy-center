import { ActionBuilder } from "../../actions/ActionBuilder";
import { useApp } from "../../../store/AppContext";
import { WizardFooter } from "../WizardFooter";

export function CustomizationStep() {
  const { pkg, updatePackage, goNext, goBack } = useApp();

  return (
    <div className="wizard-step">
      <h2>Anpassningar</h2>
      <p className="lead">
        Valfria registry-, fil- och PowerShell-steg. PSADT-dialog efter installation är av som
        standard.
      </p>

      <div className="panel-card">
        <h3>Meddelande efter installation</h3>
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={pkg.customization.showPostInstallMessage}
            onChange={(e) =>
              updatePackage((p) => ({
                ...p,
                customization: {
                  ...p.customization,
                  showPostInstallMessage: e.target.checked,
                },
              }))
            }
          />
          Visa meddelande efter installation
        </label>
        {pkg.customization.showPostInstallMessage && (
          <>
            <div className="form-field">
              <label>Meddelande</label>
              <textarea
                rows={2}
                value={pkg.customization.postInstallMessage}
                onChange={(e) =>
                  updatePackage((p) => ({
                    ...p,
                    customization: {
                      ...p.customization,
                      postInstallMessage: e.target.value,
                    },
                  }))
                }
              />
            </div>
            <div className="form-field">
              <label>Knapptext</label>
              <input
                value={pkg.customization.postInstallButtonText}
                onChange={(e) =>
                  updatePackage((p) => ({
                    ...p,
                    customization: {
                      ...p.customization,
                      postInstallButtonText: e.target.value,
                    },
                  }))
                }
              />
            </div>
          </>
        )}
      </div>

      <div className="panel-card">
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={pkg.customization.enableRepair}
            onChange={(e) =>
              updatePackage((p) => ({
                ...p,
                customization: {
                  ...p.customization,
                  enableRepair: e.target.checked,
                },
              }))
            }
          />
          Aktivera Repair (MSI ProductCode)
        </label>
        <p className="muted small">
          Genererar Start-ADTMsiProcess -Action Repair i Repair-fasen utan Zero-Config.
        </p>
      </div>

      <div className="panel-card">
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={pkg.customization.keepDesktopClean}
            onChange={(e) =>
              updatePackage((p) => ({
                ...p,
                customization: {
                  ...p.customization,
                  keepDesktopClean: e.target.checked,
                },
              }))
            }
          />
          Keep Desktop Clean (remove desktop shortcuts)
        </label>
        <p className="muted small">
          Generates a post-install action that removes desktop shortcuts matching the application
          name. Start Menu shortcuts are kept.
        </p>
      </div>

      <div className="form-field">
        <label>Anteckningar</label>
        <textarea
          rows={2}
          value={pkg.customizationNotes}
          onChange={(e) =>
            updatePackage((p) => ({ ...p, customizationNotes: e.target.value }))
          }
        />
      </div>

      <h3>Extra install-steg</h3>
      <p className="muted small">
        Använd + för registry (Set-ADTRegistryKey), filkopiering (Copy-ADTFile) och mera.
      </p>
      <ActionBuilder
        phase="install"
        actions={pkg.installActions}
        sourceFiles={pkg.sourceFiles}
        onChange={(installActions) =>
          updatePackage((p) => ({ ...p, installActions }))
        }
      />

      <WizardFooter step="customization" onBack={goBack} onNext={goNext} />
    </div>
  );
}
