import { ActionBuilder } from "../components/actions/ActionBuilder";
import { useApp } from "../store/AppContext";

export function InstallActionsPage() {
  const { pkg, updatePackage } = useApp();
  if (!pkg) return null;

  return (
    <ActionBuilder
      phase="install"
      actions={pkg.installActions}
      sourceFiles={pkg.sourceFiles}
      onChange={(installActions) =>
        updatePackage((p) => ({ ...p, installActions }))
      }
    />
  );
}
