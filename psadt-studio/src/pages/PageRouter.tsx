import { useApp } from "../store/AppContext";
import { OverviewPage } from "./OverviewPage";
import { PackageInfoPage } from "./PackageInfoPage";
import { SourceFilesPage } from "./SourceFilesPage";
import { InstallActionsPage } from "./InstallActionsPage";
import { UninstallActionsPage } from "./UninstallActionsPage";
import { DetectionPage } from "./DetectionPage";
import { RequirementsPage } from "./RequirementsPage";
import { PreviewPage } from "./PreviewPage";
import { BuildPage } from "./BuildPage";
import { LogsPage } from "./LogsPage";
import { SecurityPage } from "./SecurityPage";
import { SettingsPage } from "./SettingsPage";

export function PageRouter() {
  const { page } = useApp();

  switch (page) {
    case "overview":
      return <OverviewPage />;
    case "packageInfo":
      return <PackageInfoPage />;
    case "sourceFiles":
      return <SourceFilesPage />;
    case "installActions":
      return <InstallActionsPage />;
    case "uninstallActions":
      return <UninstallActionsPage />;
    case "detection":
      return <DetectionPage />;
    case "requirements":
      return <RequirementsPage />;
    case "preview":
      return <PreviewPage />;
    case "build":
      return <BuildPage />;
    case "logs":
      return <LogsPage />;
    case "security":
      return <SecurityPage />;
    case "settings":
      return <SettingsPage />;
    default:
      return <OverviewPage />;
  }
}
