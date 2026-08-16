import { NAV_ITEMS, type NavPage } from "../../navigation";
import { useApp } from "../../store/AppContext";
import { logButtonClick, showToast } from "../../utils/toast";

const PAGE_TITLES: Record<NavPage, string> = {
  overview: "Overview",
  packageInfo: "Package Info",
  sourceFiles: "Source Files",
  installActions: "Install Actions",
  uninstallActions: "Uninstall Actions",
  detection: "Detection",
  requirements: "Requirements",
  preview: "Code Preview",
  build: "Build",
  logs: "Logs",
  security: "Säkerhet & distribution",
  settings: "Settings",
};

function groupLabel(group: string) {
  if (group === "workspace") return "Workspace";
  if (group === "package") return "Package";
  return "Output";
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { page, setPage, pkg, savePackage, openPackage, openFinishedPackage, validationIssues } =
    useApp();
  const errors = validationIssues.filter((v) => v.severity === "error").length;
  const warnings = validationIssues.filter((v) => v.severity === "warning").length;

  const groups = ["workspace", "package", "output"] as const;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <h1>PSADT Studio</h1>
          <p>PSAppDeployToolkit v4.1.x</p>
        </div>
        {groups.map((group) => (
          <div key={group}>
            <div className="nav-group-label">{groupLabel(group)}</div>
            {NAV_ITEMS.filter((n) => n.group === group).map((item) => (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${page === item.id ? "active" : ""}`}
                onClick={() => setPage(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        ))}
      </aside>
      <div className="main-area">
        <header className="top-bar">
          <div>
            <h2>{PAGE_TITLES[page]}</h2>
            {pkg && (
              <p className="muted" style={{ margin: "0.2rem 0 0", fontSize: "0.8rem" }}>
                {pkg.metadata.applicationName} v{pkg.metadata.version}
                {pkg.isDirty ? " · Unsaved changes" : ""}
                {errors > 0 && ` · ${errors} error(s)`}
                {warnings > 0 && ` · ${warnings} warning(s)`}
              </p>
            )}
          </div>
          <div className="top-bar-actions">
            <button
              type="button"
              className="btn"
              onClick={() => {
                logButtonClick("Spara projekt");
                showToast("Sparar projekt…");
                void savePackage().then(() => showToast("Projekt sparat.", "success"));
              }}
            >
              Spara
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                logButtonClick("Öppna projekt");
                showToast("Öppnar projekt…");
                void openPackage();
              }}
            >
              Öppna
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void openFinishedPackage()}
            >
              Gå till ditt färdiga paket
            </button>
          </div>
        </header>
        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}
