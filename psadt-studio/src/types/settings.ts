/** Global PSADT dialog branding (Settings), copied into each package Assets on build. */
export interface PsadtGlobalBranding {
  companyLogoPath: string;
  appIconPath: string;
  bannerClassicPath: string;
  dialogTheme: string;
}

import type { BrandingAssets } from "./branding";

export function settingsBrandingToAssets(branding: PsadtGlobalBranding): BrandingAssets {
  return {
    companyLogoPath: branding.companyLogoPath,
    appIconPath: branding.appIconPath,
    bannerClassicPath: branding.bannerClassicPath,
    installBannerPath: "",
    dialogIconPath: "",
  };
}

export function createEmptyPsadtBranding(): PsadtGlobalBranding {
  return {
    companyLogoPath: "",
    appIconPath: "",
    bannerClassicPath: "",
    dialogTheme: "",
  };
}
