import { describe, it, expect } from "vitest";
import { parseAsrEvents } from "../security/asrDiagnostics";
import { findAsrRule, asrRuleName, UNKNOWN_EXE_RULE_GUID } from "../security/asrRules";
import { assessExecutable, looksCreatedByStudio } from "../security/exeSecurity";
import { validateGeneratedScript, validateCommandLine } from "../validation/psadtValidation";

describe("ASR rule registry", () => {
  it("resolves the unknown-executable rule by GUID", () => {
    const rule = findAsrRule(UNKNOWN_EXE_RULE_GUID);
    expect(rule).toBeDefined();
    expect(rule?.blocksUnknownExecutables).toBe(true);
  });

  it("matches GUID case-insensitively and with braces", () => {
    expect(findAsrRule("{01443614-CD74-433A-B99E-2ECDC07BFC25}")).toBeDefined();
  });

  it("names unknown GUIDs gracefully", () => {
    expect(asrRuleName("00000000-0000-0000-0000-000000000000")).toContain("Okänd");
  });
});

describe("ASR diagnostics parser", () => {
  it("identifies a blocking event with the unknown-exe rule and PSADT path", () => {
    const log = [
      "TimeCreated : 2026-05-29 10:00:00",
      "Id          : 1121",
      "Message     : Microsoft Defender Exploit Guard has blocked an operation that is not allowed by your IT administrator.",
      "  ID: 01443614-cd74-433a-b99e-2ecdc07bfc25",
      "  Path: C:\\Program Files\\PSADT Studio\\psadt-studio.exe",
      "  Process Name: C:\\Windows\\explorer.exe",
    ].join("\n");
    const res = parseAsrEvents(log);
    expect(res.findings).toHaveLength(1);
    const f = res.findings[0];
    expect(f.ruleGuid.toLowerCase()).toBe(UNKNOWN_EXE_RULE_GUID);
    expect(f.action).toBe("blocked");
    expect(f.blockedPath).toContain("psadt-studio.exe");
    expect(f.fileName).toBe("psadt-studio.exe");
    expect(f.createdByStudio).toBe(true);
    expect(f.suggestion.toLowerCase()).toContain("signering");
  });

  it("parses multiple events and ignores non-ASR text", () => {
    const log = [
      "Just some unrelated log line without a guid",
      "",
      "TimeCreated : 2026-05-29",
      "Id : 1122",
      "Message : Attack Surface Reduction audited ID: 01443614-cd74-433a-b99e-2ecdc07bfc25 Path: D:\\Tools\\Setup.exe",
    ].join("\n");
    const res = parseAsrEvents(log);
    expect(res.findings).toHaveLength(1);
    expect(res.findings[0].action).toBe("audited");
  });

  it("returns no findings for empty input", () => {
    expect(parseAsrEvents("").findings).toHaveLength(0);
  });
});

describe("Executable ASR risk model", () => {
  it("flags unsigned studio binary as high risk", () => {
    const a = assessExecutable({
      exists: true,
      filePath: "C:\\PSADT Studio\\wrapper.exe",
      fileName: "wrapper.exe",
      fileType: "EXE",
      signed: false,
      signatureStatus: "NotSigned",
      publisher: "",
      sha256: "abc",
    });
    expect(a.asrRisk).toBe("high");
    expect(a.createdByStudio).toBe(true);
  });

  it("rates signed vendor binary as low risk", () => {
    const a = assessExecutable({
      exists: true,
      filePath: "C:\\Vendor\\Setup.exe",
      fileName: "Setup.exe",
      fileType: "EXE",
      signed: true,
      signatureStatus: "Valid",
      publisher: "Vendor Inc",
      sha256: "def",
    });
    expect(a.asrRisk).toBe("low");
  });

  it("rates signed studio binary as medium (no guarantee)", () => {
    const a = assessExecutable({
      exists: true,
      filePath: "C:\\PSADT-Studio\\psadt-studio.exe",
      fileName: "psadt-studio.exe",
      fileType: "EXE",
      signed: true,
      signatureStatus: "Valid",
      publisher: "Ramklo",
      sha256: "ghi",
    });
    expect(a.asrRisk).toBe("medium");
  });

  it("detects studio-created paths", () => {
    expect(looksCreatedByStudio("C:\\x\\PSADT Studio\\a.exe")).toBe(true);
    expect(looksCreatedByStudio("C:\\Vendor\\a.exe")).toBe(false);
  });
});

describe("Defender/ASR exclusion guard", () => {
  it("blocks Add-MpPreference exclusion path", () => {
    const f = validateCommandLine("Add-MpPreference -ExclusionPath 'C:\\App'");
    expect(f.some((x) => x.rule === "defender-exclusion-path" && x.severity === "error")).toBe(true);
  });

  it("blocks ASR-only exclusions", () => {
    const f = validateCommandLine(
      "Add-MpPreference -AttackSurfaceReductionOnlyExclusions 'C:\\App\\x.exe'",
    );
    expect(f.some((x) => x.rule === "defender-asr-exclusion")).toBe(true);
  });

  it("blocks disabling realtime monitoring", () => {
    const f = validateCommandLine("Set-MpPreference -DisableRealtimeMonitoring $true");
    expect(f.some((x) => x.rule === "defender-disable-rtp")).toBe(true);
  });

  it("makes a full script invalid when an exclusion is present", () => {
    const script = [
      "Start-ADTProcess -FilePath 'Setup.exe' -ArgumentList '/silent'",
      "Add-MpPreference -ExclusionProcess 'Setup.exe'",
    ].join("\n");
    const result = validateGeneratedScript(script);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.rule.startsWith("defender-"))).toBe(true);
  });
});
