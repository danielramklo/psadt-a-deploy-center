import { useApp } from "../store/AppContext";
import { ForgeShell } from "./ForgeShell";
import { ToastHost } from "../components/common/ToastHost";
import { ConfirmScriptModal } from "../components/common/ConfirmScriptModal";
import { BuildProgressModal } from "../components/build/BuildProgressModal";
import { AnalyzeInstallerModal } from "../components/analyze/AnalyzeInstallerModal";
import { AutoPackageModal } from "../components/analyze/AutoPackageModal";
import { PreflightModal } from "./PreflightModal";
import { PackagingApp } from "../packaging/PackagingApp";

export function ForgeApp() {
  const { packagingMode, pendingScript, exportPsadtPackage } = useApp();

  if (packagingMode) {
    return (
      <>
        <ToastHost />
        <PackagingApp />
      </>
    );
  }

  return (
    <>
      <ToastHost />
      <ForgeShell />
      <AnalyzeInstallerModal />
      <AutoPackageModal />
      <PreflightModal />
      <BuildProgressModal />
      {pendingScript && (
        <ConfirmScriptModal
          title="Confirm PSADT package build"
          onConfirm={() => exportPsadtPackage(true)}
        />
      )}
    </>
  );
}
