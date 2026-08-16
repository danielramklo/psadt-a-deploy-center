import type { BrandingAssets } from "../../types/branding";
import { convertFileSrc } from "@tauri-apps/api/core";

function assetUrl(path: string): string | null {
  if (!path.trim()) return null;
  try {
    return convertFileSrc(path);
  } catch {
    return null;
  }
}

export function BrandingPreview({ branding }: { branding: BrandingAssets }) {
  const logo = assetUrl(branding.companyLogoPath);
  const icon = assetUrl(branding.appIconPath);
  const banner = assetUrl(branding.bannerClassicPath || branding.installBannerPath);

  return (
    <div className="branding-preview">
      <p className="preview-label">Förhandsvisning (ungefärlig PSADT-dialog)</p>
      <div className="dialog-mockup">
        {banner && (
          <div
            className="mockup-banner"
            style={{ backgroundImage: `url(${banner})` }}
          />
        )}
        <div className="mockup-body">
          <div className="mockup-header">
            {icon ? (
              <img src={icon} alt="" className="mockup-icon" />
            ) : (
              <div className="mockup-icon placeholder" />
            )}
            <div>
              <strong>Installation</strong>
              <p className="muted">PSADT Studio förhandsvisning</p>
            </div>
            {logo && <img src={logo} alt="" className="mockup-logo" />}
          </div>
          <p>Applikationen installeras. Vänta medan installationen slutförs.</p>
          <div className="mockup-actions">
            <span className="mock-btn primary">OK</span>
          </div>
        </div>
      </div>
    </div>
  );
}
