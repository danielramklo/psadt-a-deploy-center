import { useState } from "react";
import { DETAIL_SECTIONS, type DetailSection } from "../../navigation";
import { useApp } from "../../store/AppContext";
import { Icon } from "../Icon";
import { PackageIcon } from "../../components/dashboard/PackageIcon";
import { OverviewTab } from "./OverviewTab";
import { AdvisorTab } from "./AdvisorTab";
import { HealthTab } from "./HealthTab";
import { ReleaseNotesTab } from "./ReleaseNotesTab";
import { ArgumentsTab } from "./ArgumentsTab";
import { RegistryTab } from "./RegistryTab";
import { HistoryTab } from "./HistoryTab";
import { SccmTab } from "./SccmTab";
import { IntuneTab } from "./IntuneTab";
import { TestingTab } from "./TestingTab";
import { TestLabTab } from "./TestLabTab";
import { LogAnalyzerTab } from "./LogAnalyzerTab";
import { TroubleshootingTab } from "./TroubleshootingTab";
import { PortalIconTab } from "./PortalIconTab";
import { PackageInfoPage } from "../../pages/PackageInfoPage";
import { DetectionPage } from "../../pages/DetectionPage";
import { SourceFilesPage } from "../../pages/SourceFilesPage";
import { InstallActionsPage } from "../../pages/InstallActionsPage";
import { UninstallActionsPage } from "../../pages/UninstallActionsPage";
import { openPathSafely } from "../../utils/safeOpen";
import { showToast } from "../../utils/toast";
import { ViewPsadtCodeModal } from "../../components/package/ViewPsadtCodeModal";
import { VersionDiffModal } from "../../components/package/VersionDiffModal";

function packageStatus(pkg: ReturnType<typeof useApp>["pkg"]): { label: string; cls: string } {
  if (pkg.intuneWinPath?.trim()) return { label: "Ready for Intune", cls: "ok" };
  if (pkg.lastExportPath?.trim()) return { label: "Built", cls: "ok" };
  if (pkg.isDirty) return { label: "Unsaved changes", cls: "warn" };
  return { label: "Draft", cls: "warn" };
}

function SectionContent({ section }: { section: DetailSection }) {
  switch (section) {
    case "overview":
      return <OverviewTab />;
    case "advisor":
      return <AdvisorTab />;
    case "health":
      return <HealthTab />;
    case "installer":
      return <PackageInfoPage />;
    case "arguments":
      return <ArgumentsTab />;
    case "detection":
      return (
        <>
          <DetectionPage />
          <RegistryTab />
        </>
      );
    case "files":
      return (
        <>
          <SourceFilesPage />
          <InstallActionsPage />
          <UninstallActionsPage />
        </>
      );
    case "companyPortal":
      return <PortalIconTab />;
    case "intune":
      return <IntuneTab />;
    case "sccm":
      return <SccmTab />;
    case "testing":
      return <TestingTab />;
    case "testLab":
      return <TestLabTab />;
    case "logAnalyzer":
      return <LogAnalyzerTab />;
    case "troubleshooting":
      return <TroubleshootingTab />;
    case "releaseNotes":
      return <ReleaseNotesTab />;
    case "history":
      return <HistoryTab />;
    default:
      return <OverviewTab />;
  }
}

export function PackageDetail() {
  const {
    pkg,
    detailTab,
    setDetailTab,
    closeDetail,
    runBuild,
    buildIntuneWinForCurrent,
    savePackage,
    startNewVersion,
    openPreflight,
    previousVersionSnapshot,
  } = useApp();

  const [psadtCodeOpen, setPsadtCodeOpen] = useState(false);
  const [versionDiffOpen, setVersionDiffOpen] = useState(false);
  const status = packageStatus(pkg);
  const section = detailTab as DetailSection;

  const openOutput = () => {
    if (!pkg.lastExportPath?.trim()) {
      showToast("Build the package first.", "warn");
      return;
    }
    void openPathSafely(pkg.lastExportPath, "folder", "Open Output Folder");
  };

  const openReadme = () => {
    if (!pkg.lastExportPath?.trim()) {
      showToast("Build the package first.", "warn");
      return;
    }
    void openPathSafely(`${pkg.lastExportPath}\\README.md`, "file", "Open Documentation");
  };

  return (
    <div className="package-detail">
      <div className="detail-actionbar sticky-actionbar">
        <button type="button" className="btn btn-ghost back-btn" onClick={closeDetail}>
          ← Back
        </button>
        <div className="detail-identity">
          <PackageIcon iconPath={pkg.portalIcon.path} applicationName={pkg.metadata.applicationName} />
          <div>
            <h2>{pkg.metadata.applicationName || "(Untitled package)"}</h2>
            <p className="muted">
              v{pkg.metadata.version || "?"} · {pkg.metadata.publisher || "Unknown publisher"}
            </p>
            <span className={`status-pill ${status.cls}`}>{status.label}</span>
          </div>
        </div>
        <div className="detail-actions">
          <button type="button" className="btn btn-secondary" onClick={() => void savePackage()}>
            Save
          </button>
          <button type="button" className="btn btn-secondary" onClick={openPreflight}>
            <Icon name="check" size={16} /> Pre-flight
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => setPsadtCodeOpen(true)}>
            <Icon name="code" size={16} /> View Generated PSADT Code
          </button>
          {previousVersionSnapshot && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setVersionDiffOpen(true)}
            >
              <Icon name="code" size={16} /> Compare Versions
            </button>
          )}
          <button type="button" className="btn btn-build" onClick={() => void runBuild()}>
            <Icon name="build" size={16} /> Build
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => void buildIntuneWinForCurrent()}>
            Build IntuneWin
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() =>
              void startNewVersion({
                id: pkg.id,
                applicationName: pkg.metadata.applicationName,
                publisher: pkg.metadata.publisher,
                currentVersion: pkg.metadata.version,
                previousVersions: [],
                productCode: pkg.msiMetadata?.productCode ?? "",
                upgradeCode: pkg.msiMetadata?.upgradeCode ?? "",
                sourceInstallerPath: pkg.sourceFiles[0]?.path ?? "",
                outputPath: pkg.lastExportPath ?? "",
                lastBuildDate: "",
                lastBuildStatus: "",
                detectionMethod: "",
                iconPath: pkg.portalIcon.path ?? "",
                description: pkg.metadata.description,
                packageProjectPath: pkg.projectPath ?? "",
                repositoryTag: pkg.repositoryTag ?? "",
                installerType: pkg.packageMode,
                intuneWinPath: pkg.intuneWinPath ?? "",
                lastBuildDurationMs: 0,
              })
            }
          >
            Create New Version
          </button>
          <button type="button" className="btn btn-secondary" disabled={!pkg.lastExportPath} onClick={openOutput}>
            <Icon name="external" size={14} /> Open Output Folder
          </button>
          <button type="button" className="btn btn-ghost" disabled={!pkg.lastExportPath} onClick={openReadme}>
            Open Documentation
          </button>
        </div>
      </div>

      <div className="detail-body section-layout">
        <nav className="detail-section-nav" aria-label="Package sections">
          {DETAIL_SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`detail-section-item ${section === s.id ? "active" : ""}`}
              onClick={() => setDetailTab(s.id)}
            >
              {s.label}
            </button>
          ))}
        </nav>
        <div className="detail-main">
          <SectionContent section={section} />
        </div>
      </div>
      <ViewPsadtCodeModal open={psadtCodeOpen} onClose={() => setPsadtCodeOpen(false)} />
      <VersionDiffModal open={versionDiffOpen} onClose={() => setVersionDiffOpen(false)} />
    </div>
  );
}
