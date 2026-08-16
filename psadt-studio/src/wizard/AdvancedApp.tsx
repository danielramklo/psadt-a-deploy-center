import { AppShell } from "../components/layout/AppShell";
import { PageRouter } from "../pages/PageRouter";
import { useApp } from "../store/AppContext";
import { ConfirmScriptModal } from "../components/common/ConfirmScriptModal";
import { ToastHost } from "../components/common/ToastHost";

export function AdvancedApp() {
  const { setAdvancedMode, pendingScript, exportPsadtPackage } = useApp();

  return (
    <>
      <ToastHost />
      <div className="advanced-banner">
        <span>Avancerat läge</span>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => setAdvancedMode(false)}
        >
          ← Tillbaka till guiden
        </button>
      </div>
      <AppShell>
        <PageRouter />
      </AppShell>
      {pendingScript && (
        <ConfirmScriptModal
          title="Bekräfta export"
          onConfirm={() => exportPsadtPackage(true)}
        />
      )}
    </>
  );
}
