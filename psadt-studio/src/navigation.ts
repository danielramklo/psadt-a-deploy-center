export type NavPage =
  | "overview"
  | "packageInfo"
  | "sourceFiles"
  | "installActions"
  | "uninstallActions"
  | "detection"
  | "requirements"
  | "preview"
  | "build"
  | "logs"
  | "security"
  | "settings";

export interface NavItem {
  id: NavPage;
  label: string;
  group: "workspace" | "package" | "output";
}

/* ------------------------------------------------------------------ */
/* DeployCenter primary navigation                                     */
/* ------------------------------------------------------------------ */

export type ForgeSection =
  | "dashboard"
  | "library"
  | "new"
  | "repository"
  | "settings"
  | "logs"
  | "help";

export interface ForgeNavItem {
  id: ForgeSection;
  label: string;
  icon: string;
}

export const FORGE_NAV_ITEMS: ForgeNavItem[] = [
  { id: "dashboard", label: "Dashboard", icon: "grid" },
  { id: "library", label: "Package Library", icon: "boxes" },
  { id: "new", label: "New Package", icon: "plus" },
  { id: "repository", label: "Repository", icon: "folder" },
  { id: "settings", label: "Settings", icon: "gear" },
  { id: "logs", label: "Logs", icon: "list" },
  { id: "help", label: "Help", icon: "help" },
];

export const FORGE_SECTION_TITLES: Record<ForgeSection, string> = {
  dashboard: "Dashboard",
  library: "Package Library",
  new: "New Package",
  repository: "Repository",
  settings: "Settings",
  logs: "Logs",
  help: "Help",
};

/** Package project sections (sidebar navigation in detail view). */
export type DetailSection =
  | "overview"
  | "advisor"
  | "health"
  | "installer"
  | "arguments"
  | "detection"
  | "files"
  | "companyPortal"
  | "intune"
  | "sccm"
  | "testing"
  | "testLab"
  | "logAnalyzer"
  | "troubleshooting"
  | "releaseNotes"
  | "history";

/** @deprecated use DetailSection */
export type DetailTab = DetailSection;

export interface DetailSectionItem {
  id: DetailSection;
  label: string;
}

export const DETAIL_SECTIONS: DetailSectionItem[] = [
  { id: "overview", label: "Overview" },
  { id: "advisor", label: "Packaging Advisor" },
  { id: "health", label: "Health Score" },
  { id: "installer", label: "Installer" },
  { id: "arguments", label: "Arguments" },
  { id: "detection", label: "Detection" },
  { id: "files", label: "Files & Actions" },
  { id: "companyPortal", label: "Company Portal" },
  { id: "intune", label: "Intune" },
  { id: "sccm", label: "SCCM" },
  { id: "testing", label: "Testing" },
  { id: "testLab", label: "Test Lab" },
  { id: "logAnalyzer", label: "Log Analyzer" },
  { id: "troubleshooting", label: "Troubleshooting" },
  { id: "releaseNotes", label: "Release Notes" },
  { id: "history", label: "History" },
];

/** @deprecated use DETAIL_SECTIONS */
export const DETAIL_TABS = DETAIL_SECTIONS;

export const NAV_ITEMS: NavItem[] = [
  { id: "overview", label: "Overview", group: "workspace" },
  { id: "packageInfo", label: "Package Info", group: "package" },
  { id: "sourceFiles", label: "Source Files", group: "package" },
  { id: "installActions", label: "Install Actions", group: "package" },
  { id: "uninstallActions", label: "Uninstall Actions", group: "package" },
  { id: "detection", label: "Detection", group: "package" },
  { id: "requirements", label: "Requirements", group: "package" },
  { id: "preview", label: "Preview", group: "output" },
  { id: "build", label: "Build", group: "output" },
  { id: "logs", label: "Logs", group: "output" },
  { id: "security", label: "Security & Distribution", group: "output" },
  { id: "settings", label: "Settings", group: "workspace" },
];

export type SettingsCategory =
  | "general"
  | "appearance"
  | "repository"
  | "psadt"
  | "intune"
  | "branding"
  | "backup"
  | "advanced"
  | "about";

export interface SettingsCategoryItem {
  id: SettingsCategory;
  label: string;
}

export const SETTINGS_CATEGORIES: SettingsCategoryItem[] = [
  { id: "general", label: "General" },
  { id: "appearance", label: "Appearance" },
  { id: "repository", label: "Repository" },
  { id: "psadt", label: "PSADT" },
  { id: "intune", label: "Intune" },
  { id: "branding", label: "Branding" },
  { id: "backup", label: "Backup & Restore" },
  { id: "advanced", label: "Advanced" },
  { id: "about", label: "About" },
];
