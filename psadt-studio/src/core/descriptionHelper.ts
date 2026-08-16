import type { MsiMetadata } from "../types/package";

export interface MsiDescriptionFields {
  productName: string;
  productVersion: string;
  manufacturer: string;
  comments?: string;
  subject?: string;
  description?: string;
}

export function buildDescriptionFromMsi(fields: MsiDescriptionFields): string {
  const fromProps = [
    fields.description?.trim(),
    fields.comments?.trim(),
    fields.subject?.trim(),
  ].find((v) => v && v.length > 8);
  if (fromProps) return fromProps;

  const name = fields.productName.trim() || "Application";
  const version = fields.productVersion.trim();
  const versionPart = version ? ` ${version}` : "";
  return `${name}${versionPart} installation package for managed deployment via Microsoft Intune or Configuration Manager.`;
}

export function buildDescriptionFallback(
  applicationName: string,
  version: string,
): string {
  const name = applicationName.trim() || "Application";
  const versionPart = version.trim() ? ` ${version.trim()}` : "";
  return `${name}${versionPart} installation package for managed deployment via Microsoft Intune or Configuration Manager.`;
}

export interface OnlineDescriptionResult {
  description: string;
  source: string;
}

/** Suggested neutral text when online lookup is unavailable. */
export function suggestOnlineDescription(
  productName: string,
  manufacturer: string,
): OnlineDescriptionResult {
  const name = productName.trim() || "This application";
  const vendor = manufacturer.trim();
  const vendorPart = vendor ? ` from ${vendor}` : "";
  return {
    description: `${name} is a Windows application${vendorPart}. This package installs ${name} for managed enterprise deployment via Microsoft Intune or Configuration Manager.`,
    source: "Automatiskt föreslagen beskrivning (ingen extern källa ansluten).",
  };
}

export function msiFieldsFromMetadata(meta: MsiMetadata): MsiDescriptionFields {
  return {
    productName: meta.productName,
    productVersion: meta.productVersion,
    manufacturer: meta.manufacturer,
    comments: meta.comments,
    subject: meta.subject,
    description: meta.description,
  };
}
