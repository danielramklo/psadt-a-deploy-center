import { useEffect } from "react";
import { useApp } from "../../store/AppContext";
import type { IntakeAnswers } from "../../types/package";
import type { InstallerAnalysisReport } from "../../core/installerAnalysis";

interface ChoiceProps {
  label: string;
  hint?: string;
  options: { value: string; label: string }[];
  value: string | undefined;
  onChange: (value: string) => void;
}

function ChoiceRow({ label, hint, options, value, onChange }: ChoiceProps) {
  return (
    <div className="intake-row">
      <div className="intake-q">
        <div className="intake-label">{label}</div>
        {hint && <div className="muted">{hint}</div>}
      </div>
      <div className="intake-options">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            className={`intake-chip ${value === o.value ? "active" : ""}`}
            onClick={() => onChange(o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

const YES_NO = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

export function GuidedIntakeStep({ report }: { report: InstallerAnalysisReport | null }) {
  const { pkg, updatePackage } = useApp();
  const intake = pkg.intake ?? {};

  // Pre-fill once from analysis + current package state.
  useEffect(() => {
    if (pkg.intake) return;
    const prefilled: IntakeAnswers = {
      installerType: report?.installerType ?? pkg.packageMode.toUpperCase(),
      context: pkg.metadata.installBehavior === "User" ? "User" : "System",
      showUi: false,
      uninstallInPortal: true,
      needsLicenseOrServer: (pkg.variables?.length ?? 0) > 0,
      createsDesktopShortcuts: false,
      removeDesktopShortcuts: true,
      requiresPrerequisites: (report?.possiblePrerequisites?.length ?? 0) > 0,
      createStartMenuShortcut: true,
      isUpdate: false,
      keepDesktopClean: true,
    };
    updatePackage((p) => ({ ...p, intake: prefilled }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = <K extends keyof IntakeAnswers>(key: K, value: IntakeAnswers[K]) => {
    updatePackage((p) => ({ ...p, intake: { ...(p.intake ?? {}), [key]: value } }));
  };

  const setBool = (key: keyof IntakeAnswers, v: string) => set(key, (v === "yes") as never);
  const boolVal = (b: boolean | undefined) => (b === undefined ? undefined : b ? "yes" : "no");

  return (
    <section className="panel">
      <h3>Guided Intake</h3>
      <p className="muted">
        Answers are pre-filled from installer analysis. Adjust where needed — they shape the
        generated package and documentation.
      </p>

      <div className="intake-list">
        <ChoiceRow
          label="What kind of package is this?"
          value={intake.installerType}
          options={["MSI", "EXE", "MSIX", "Script", "Advanced"].map((v) => ({ value: v, label: v }))}
          onChange={(v) => set("installerType", v)}
        />
        <ChoiceRow
          label="Install context"
          hint="Most managed apps install as System."
          value={intake.context}
          options={[
            { value: "System", label: "System" },
            { value: "User", label: "User" },
          ]}
          onChange={(v) => {
            set("context", v as "System" | "User");
            updatePackage((p) => ({
              ...p,
              metadata: { ...p.metadata, installBehavior: v === "User" ? "User" : "System" },
            }));
          }}
        />
        <ChoiceRow label="Show UI during install?" value={boolVal(intake.showUi)} options={YES_NO} onChange={(v) => setBool("showUi", v)} />
        <ChoiceRow label="Allow uninstall in Company Portal?" value={boolVal(intake.uninstallInPortal)} options={YES_NO} onChange={(v) => setBool("uninstallInPortal", v)} />
        <ChoiceRow label="Requires license key or server name?" value={boolVal(intake.needsLicenseOrServer)} options={YES_NO} onChange={(v) => setBool("needsLicenseOrServer", v)} />
        <ChoiceRow label="Does the app create desktop shortcuts?" value={boolVal(intake.createsDesktopShortcuts)} options={YES_NO} onChange={(v) => setBool("createsDesktopShortcuts", v)} />
        <ChoiceRow label="Keep desktop clean (remove desktop shortcuts)?" hint="Recommended. Keeps Start Menu shortcuts only." value={boolVal(intake.keepDesktopClean)} options={YES_NO} onChange={(v) => setBool("keepDesktopClean", v)} />
        <ChoiceRow label="Create Start Menu shortcut?" value={boolVal(intake.createStartMenuShortcut)} options={YES_NO} onChange={(v) => setBool("createStartMenuShortcut", v)} />
        <ChoiceRow label="Does the app require prerequisites?" value={boolVal(intake.requiresPrerequisites)} options={YES_NO} onChange={(v) => setBool("requiresPrerequisites", v)} />
        <ChoiceRow label="Is this an update to an existing package?" value={boolVal(intake.isUpdate)} options={YES_NO} onChange={(v) => setBool("isUpdate", v)} />
      </div>
    </section>
  );
}
