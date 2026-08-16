import type { ExitCodeRule } from "../../types/packagingAnalysis";

/** Standard Windows installer exit codes with Intune/SCCM behavior mapping. */
export const DEFAULT_EXIT_CODES: ExitCodeRule[] = [
  {
    code: 0,
    meaning: "Success",
    intuneBehavior: "success",
    sccmBehavior: "success",
  },
  {
    code: 3010,
    meaning: "Success, soft reboot required",
    intuneBehavior: "softReboot",
    sccmBehavior: "softReboot",
  },
  {
    code: 1641,
    meaning: "Success, hard reboot initiated",
    intuneBehavior: "hardReboot",
    sccmBehavior: "hardReboot",
  },
  {
    code: 1603,
    meaning: "Fatal error during installation",
    intuneBehavior: "failed",
    sccmBehavior: "failed",
  },
  {
    code: 1618,
    meaning: "Another installation is already in progress",
    intuneBehavior: "retry",
    sccmBehavior: "retry",
  },
];

export function exitBehaviorLabel(behavior: ExitCodeRule["intuneBehavior"]): string {
  switch (behavior) {
    case "success":
      return "Success";
    case "softReboot":
      return "Soft reboot";
    case "hardReboot":
      return "Hard reboot";
    case "retry":
      return "Retry";
    case "failed":
      return "Failed";
    default:
      return behavior;
  }
}
