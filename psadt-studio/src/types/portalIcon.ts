export interface PortalIcon {
  path: string;
  fileName: string;
  suggestedFromSource?: string;
}

export function createEmptyPortalIcon(): PortalIcon {
  return { path: "", fileName: "" };
}

export const PORTAL_ICON_EXTENSIONS = ["png", "jpg", "jpeg", "ico"];
