import type { PsadtStudioPackage } from "../types/package";
import { matchKnownPackage } from "./knowledgeBase";

export interface DocSource {
  label: string;
  url: string;
  /** Priority order per the product vision (1 = highest). */
  priority: number;
}

export interface VendorDocResearch {
  /** The single most authoritative document, if confidently known. */
  officialDoc: { url: string; confidence: number } | null;
  /** Ordered list of research entry points to open. */
  sources: DocSource[];
  topics: string[];
}

function q(text: string): string {
  return encodeURIComponent(text.trim());
}

/**
 * Build vendor documentation research entry points for a package, ordered by the
 * vision's source priority. Uses the knowledge base for the authoritative doc
 * when the app is recognised.
 */
export function researchVendorDocs(pkg: PsadtStudioPackage): VendorDocResearch {
  const known = matchKnownPackage(pkg);
  const name = pkg.metadata.applicationName || known?.name || "";
  const publisher = pkg.metadata.publisher || known?.publisher || "";
  const query = `${name} silent install deployment`.trim();

  const sources: DocSource[] = [
    { label: "Vendor documentation (web)", url: `https://www.google.com/search?q=${q(`${query} official documentation`)}`, priority: 1 },
    { label: "Vendor GitHub", url: `https://github.com/search?q=${q(`${name} silent install`)}&type=repositories`, priority: 2 },
    { label: "Microsoft Learn", url: `https://learn.microsoft.com/en-us/search/?terms=${q(`${name} deploy intune`)}`, priority: 3 },
    { label: "SilentInstallHQ", url: `https://silentinstallhq.com/?s=${q(name)}`, priority: 5 },
    { label: "Advanced Installer", url: `https://www.advancedinstaller.com/?s=${q(name)}`, priority: 6 },
    { label: "ManageEngine software library", url: `https://www.manageengine.com/products/desktop-central/software-installation/search.html?q=${q(name)}`, priority: 7 },
  ];

  if (publisher) {
    sources.splice(1, 0, {
      label: `${publisher} site search`,
      url: `https://www.google.com/search?q=${q(`site search ${publisher} ${name} enterprise deployment`)}`,
      priority: 1,
    });
  }

  return {
    officialDoc: known?.docUrl ? { url: known.docUrl, confidence: known.confidence } : null,
    sources: sources.sort((a, b) => a.priority - b.priority),
    topics: [
      "Silent install",
      "Silent uninstall",
      "Repair",
      "Upgrade",
      "Detection",
      "Intune notes",
      "SCCM notes",
      "Prerequisites",
      "Restart requirements",
    ],
  };
}
