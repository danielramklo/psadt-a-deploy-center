export interface BrandingAssets {
  companyLogoPath: string;
  appIconPath: string;
  bannerClassicPath: string;
  installBannerPath: string;
  dialogIconPath: string;
}

export function createEmptyBranding(): BrandingAssets {
  return {
    companyLogoPath: "",
    appIconPath: "",
    bannerClassicPath: "",
    installBannerPath: "",
    dialogIconPath: "",
  };
}

export interface BrandingAssetCopy {
  sourcePath: string;
  targetFileName: string;
}

/** PSADT v4 Assets folder naming */
export function brandingAssetsForExport(
  branding: BrandingAssets,
): BrandingAssetCopy[] {
  const map: [keyof BrandingAssets, string][] = [
    ["companyLogoPath", "CompanyLogo.png"],
    ["appIconPath", "AppIcon.png"],
    ["bannerClassicPath", "Banner.Classic.png"],
    ["installBannerPath", "Banner.Classic.png"],
    ["dialogIconPath", "AppIcon.png"],
  ];
  return map
    .filter(([key]) => branding[key]?.trim())
    .map(([key, target]) => ({
      sourcePath: branding[key],
      targetFileName: target,
    }));
}

export const BRANDING_IMAGE_EXTENSIONS = [
  "png",
  "jpg",
  "jpeg",
  "ico",
  "bmp",
];
