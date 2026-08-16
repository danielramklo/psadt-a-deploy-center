import { useEffect } from "react";
import { FORGE_NAV_ITEMS, FORGE_SECTION_TITLES } from "../navigation";
import {
  APP_VERSION,
  APP_BUILD_CHANNEL,
  APP_NAME,
  APP_TAGLINE,
  APP_AUTHOR,
  APP_AUTHOR_EMAIL,
  APP_AUTHOR_URL,
} from "../version";
import { useApp } from "../store/AppContext";
import { Icon } from "./Icon";
import { ForgeDashboard } from "./pages/ForgeDashboard";
import { ForgeLibrary } from "./pages/ForgeLibrary";
import { ForgeRepository } from "./pages/ForgeRepository";
import { PackageDetail } from "./detail/PackageDetail";
import { SettingsPage } from "../pages/SettingsPage";
import { LogsPage } from "../pages/LogsPage";
import { ForgeWizard } from "./wizard/ForgeWizard";
import { VersionUpdateModal } from "./VersionUpdateModal";
import { FirstRunWizard } from "./FirstRunWizard";
import { WhatsNewModal } from "./WhatsNewModal";
import { HelpPage } from "./pages/HelpPage";
import { useSetup } from "../store/SetupContext";

function SectionContent() {
  const { section } = useApp();
  switch (section) {
    case "dashboard":
      return <ForgeDashboard />;
    case "library":
      return <ForgeLibrary />;
    case "new":
      return <ForgeWizard />;
    case "repository":
      return <ForgeRepository />;
    case "settings":
      return <SettingsPage />;
    case "logs":
      return <LogsPage />;
    case "help":
      return <HelpPage />;
    default:
      return <ForgeDashboard />;
  }
}

export function ForgeShell() {
  const { section, setSection, view, closeDetail, refreshLibrary, openHelp } = useApp();
  const { setupComplete, configLoaded, openFirstRun } = useSetup();

  useEffect(() => {
    void refreshLibrary();
  }, [refreshLibrary]);

  const isWizard = section === "new" && view === "section";
  const showSetupBanner = configLoaded && !setupComplete;

  return (
    <div className="forge-shell">
      <aside className="forge-sidebar">
        <div className="forge-brand">
          <div className="forge-brand-mark">
            <Icon name="build" size={22} />
          </div>
          <div>
            <h1>{APP_NAME}</h1>
            <p>{APP_TAGLINE}</p>
          </div>
        </div>
        <nav className="forge-nav">
          {FORGE_NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`forge-nav-item ${
                view === "section" && section === item.id ? "active" : ""
              }`}
              onClick={() => {
                closeDetail();
                setSection(item.id);
              }}
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
        <div className="forge-sidebar-footer">
          <button
            type="button"
            className="footer-version-btn muted"
            title="View changelog"
            onClick={() => {
              closeDetail();
              openHelp("changelog");
            }}
          >
            v{APP_VERSION} · {APP_BUILD_CHANNEL}
          </button>
          <span className="muted app-author">
            Made by{" "}
            <a href={APP_AUTHOR_URL} target="_blank" rel="noreferrer">
              {APP_AUTHOR}
            </a>
          </span>
          <a className="muted app-author-mail" href={`mailto:${APP_AUTHOR_EMAIL}`}>
            {APP_AUTHOR_EMAIL}
          </a>
        </div>
      </aside>
      <div className={`forge-main ${isWizard ? "is-wizard" : ""}`}>
        {showSetupBanner && (
          <div className="setup-banner" role="status">
            <span>
              <strong>Setup required</strong> before building packages. Configure machine-wide
              defaults to get started.
            </span>
            <button type="button" className="btn btn-primary btn-sm" onClick={openFirstRun}>
              Open Setup
            </button>
          </div>
        )}
        {view === "detail" ? (
          <PackageDetail />
        ) : section === "new" ? (
          <SectionContent />
        ) : (
          <>
            <header className="forge-topbar">
              <h2>{FORGE_SECTION_TITLES[section]}</h2>
            </header>
            <main className="forge-content">
              <SectionContent />
            </main>
          </>
        )}
      </div>
      <VersionUpdateModal />
      <FirstRunWizard />
      <WhatsNewModal />
    </div>
  );
}
