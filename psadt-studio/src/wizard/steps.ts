export type WizardStep =
  | "start"
  | "import"
  | "appInfo"
  | "installation"
  | "customization"
  | "detection"
  | "portalIcon"
  | "review"
  | "deployment"
  | "build";

export interface WizardStepDefinition {
  id: WizardStep;
  label: string;
  shortLabel: string;
}

export const WIZARD_STEPS: WizardStepDefinition[] = [
  { id: "start", label: "Start", shortLabel: "1" },
  { id: "import", label: "Importera app", shortLabel: "2" },
  { id: "appInfo", label: "Appinformation", shortLabel: "3" },
  { id: "installation", label: "Installation", shortLabel: "4" },
  { id: "customization", label: "Anpassningar", shortLabel: "5" },
  { id: "detection", label: "Detection", shortLabel: "6" },
  { id: "portalIcon", label: "Portalikon", shortLabel: "7" },
  { id: "review", label: "Granska", shortLabel: "8" },
  { id: "deployment", label: "Intune / SCCM", shortLabel: "9" },
  { id: "build", label: "Bygg", shortLabel: "10" },
];

const NEXT_BUTTON_LABELS: Partial<Record<WizardStep, string>> = {
  start: "Fortsätt till Importera app",
  import: "Fortsätt till Appinformation",
  appInfo: "Fortsätt till Installation",
  installation: "Fortsätt till Anpassningar",
  customization: "Fortsätt till Detection",
  detection: "Fortsätt till Portalikon",
  portalIcon: "Granska paket",
  review: "Granska och bygg paket",
  deployment: "Bygg paket",
};

const SKIP_TARGETS: Partial<Record<WizardStep, WizardStep>> = {
  customization: "detection",
  portalIcon: "review",
};

export function getNextButtonLabel(step: WizardStep): string {
  if (step === "build") return "Bygg PSADT v4-paket";
  return NEXT_BUTTON_LABELS[step] ?? "Nästa";
}

export function getSkipTarget(step: WizardStep): WizardStep | null {
  return SKIP_TARGETS[step] ?? null;
}

export function wizardStepIndex(step: WizardStep): number {
  return WIZARD_STEPS.findIndex((s) => s.id === step);
}

export function nextWizardStep(step: WizardStep): WizardStep | null {
  const idx = wizardStepIndex(step);
  if (idx < 0 || idx >= WIZARD_STEPS.length - 1) return null;
  return WIZARD_STEPS[idx + 1].id;
}

export function prevWizardStep(step: WizardStep): WizardStep | null {
  const idx = wizardStepIndex(step);
  if (idx <= 0) return null;
  return WIZARD_STEPS[idx - 1].id;
}

export const NEXT_STEP_HINTS: Record<WizardStep, string> = {
  start: "Välj MSI-paket, EXE-installation eller dra in en fil för att börja.",
  import: "Dra in en MSI-fil eller bekräfta att appfilen är importerad.",
  appInfo: "Kontrollera appnamn, version, utgivare och beskrivning.",
  installation: "Granska föreslagen install- och avinstallationskod (PSADT v4).",
  customization: "Lägg till valfria registry-, fil- eller PowerShell-steg.",
  detection: "Bekräfta Intune/SCCM-detection (registry rekommenderas).",
  portalIcon: "Välj ikon för Intune Företagsportal och SCCM Software Center (valfritt).",
  review: "Granska exakt vad som skapas i det färdiga PSADT v4-paketet.",
  deployment: "Exportera Intune- och SCCM-värden, kopiera kommandon eller förbered Graph.",
  build: "Kontrollera checklistan och starta bygget.",
};
