import { IconImage } from "../common/IconImage";

interface PackageIconProps {
  iconPath?: string;
  applicationName: string;
}

export function PackageIcon({ iconPath, applicationName }: PackageIconProps) {
  const trimmed = iconPath?.trim();

  if (!trimmed) {
    return (
      <div className="pkg-icon placeholder" title="Saknar portalikon" aria-hidden>
        📱
      </div>
    );
  }

  return (
    <span title={applicationName}>
      <IconImage
        path={trimmed}
        className="pkg-icon"
        width={40}
        height={40}
        placeholder="📱"
      />
    </span>
  );
}
