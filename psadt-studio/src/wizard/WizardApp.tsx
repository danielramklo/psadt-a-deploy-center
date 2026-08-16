import { useApp } from "../store/AppContext";
import { WizardShell } from "../components/wizard/WizardShell";
import { AdvancedApp } from "./AdvancedApp";
import { ConfirmScriptModal } from "../components/common/ConfirmScriptModal";
import { BuildProgressModal } from "../components/build/BuildProgressModal";
import { ToastHost } from "../components/common/ToastHost";
import { Dashboard } from "../components/dashboard/Dashboard";
import { AnalyzeInstallerModal } from "../components/analyze/AnalyzeInstallerModal";
import { PackagingApp } from "../packaging/PackagingApp";

export function WizardApp() {
  const { advancedMode, packagingMode, homeView, pendingScript, exportPsadtPackage } = useApp();

  if (packagingMode) {
    return (
      <>
        <ToastHost />
        <PackagingApp />
      </>
    );
  }

  if (advancedMode) {
    return (
      <>
        <ToastHost />
        <AdvancedApp />
      </>
    );
  }

  if (homeView === "dashboard") {
    return (
      <>
        <ToastHost />
        <Dashboard />
        <AnalyzeInstallerModal />
        <BuildProgressModal />
      </>
    );
  }

  return (
    <>
      <ToastHost />
      <WizardShell />
      <AnalyzeInstallerModal />
      <BuildProgressModal />
      {pendingScript && (
        <ConfirmScriptModal
          title="Bekräfta bygg av PSADT-paket"
          onConfirm={() => exportPsadtPackage(true)}
        />
      )}
    </>
  );
}
