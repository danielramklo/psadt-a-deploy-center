// ---------------------------------------------------------------------------
// Single source of truth for the app version in the UI.
//
// The numeric version is injected at build time from package.json by Vite
// (see vite.config.ts `define`). Never hardcode the version in components —
// always import APP_VERSION from here.
// ---------------------------------------------------------------------------

// The __APP_*__ globals are replaced by Vite at build time
// (declared in src/vite-env.d.ts). The fallbacks keep vitest/tsc happy.
function readDefine(value: string | undefined, fallback: string): string {
  return typeof value === "string" && value.length > 0 ? value : fallback;
}

export const APP_NAME = "PSADT - A Deploy Center";
export const APP_TAGLINE =
  "Enterprise packaging for Intune, Configuration Manager and PSAppDeployToolkit v4.";

export const APP_VERSION = readDefine(
  typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : undefined,
  "0.0.0",
);

export const APP_BUILD_DATE = readDefine(
  typeof __APP_BUILD_DATE__ !== "undefined" ? __APP_BUILD_DATE__ : undefined,
  new Date().toISOString().slice(0, 10),
);

export type BuildChannel = "Development" | "Stable";
export const APP_BUILD_CHANNEL = readDefine(
  typeof __APP_BUILD_CHANNEL__ !== "undefined" ? __APP_BUILD_CHANNEL__ : undefined,
  "Development",
) as BuildChannel;

export const APP_AUTHOR = "Daniel Ramklo";
export const APP_AUTHOR_EMAIL = "daniel@ramklo.se";
export const APP_AUTHOR_URL = "https://www.ramklo.se";
export const APP_COPYRIGHT = `© ${new Date().getFullYear()} ${APP_AUTHOR}`;

/** Version shown with build channel, e.g. "1.1.0 (Development)". */
export const APP_VERSION_LABEL = `${APP_VERSION} (${APP_BUILD_CHANNEL})`;

/** PSAppDeployToolkit documentation URL for contextual help links. */
export const PSADT_DOCS_URL = "https://psappdeploytoolkit.com/docs";
