import { ActionBuilder } from "../components/actions/ActionBuilder";
import { useApp } from "../store/AppContext";

export function UninstallActionsPage() {
  const { pkg, updatePackage } = useApp();
  if (!pkg) return null;

  return (
    <ActionBuilder
      phase="uninstall"
      actions={pkg.uninstallActions}
      sourceFiles={pkg.sourceFiles}
      onChange={(uninstallActions) =>
        updatePackage((p) => ({ ...p, uninstallActions }))
      }
    />
  );
}
