import { useEffect, type Dispatch, type SetStateAction } from "react";
import { listen } from "@tauri-apps/api/event";
import type {
  BuildCompleteEvent,
  BuildProgressEvent,
  BuildProgressState,
  StepStatus,
} from "../types/buildProgress";

function mapStepStatus(raw: string): StepStatus {
  switch (raw) {
    case "running":
      return "running";
    case "done":
      return "done";
    case "error":
      return "error";
    case "warn":
      return "warn";
    default:
      return "pending";
  }
}

export function useBuildEventListener(
  setBuildProgress: Dispatch<SetStateAction<BuildProgressState>>,
) {
  useEffect(() => {
    const unlistenProgress = listen<BuildProgressEvent>(
      "build-progress",
      (event) => {
        const p = event.payload;
        setBuildProgress((prev) => {
          const next = { ...prev };
          if (p.phase === "success") {
            next.phase = "running";
          } else if (p.phase === "error") {
            next.phase = "error";
          } else if (prev.phase !== "cancelled") {
            next.phase = "running";
          }
          next.percent = p.percent;
          next.currentMessage = p.message || prev.currentMessage;
          if (p.etaSeconds !== undefined) {
            next.etaSeconds = p.etaSeconds;
          }
          if (p.logLine) {
            next.logLines = [...prev.logLines, p.logLine].slice(-500);
          }
          if (p.stepId) {
            next.steps = prev.steps.map((s) => {
              if (s.id === p.stepId) {
                return { ...s, status: mapStepStatus(p.stepStatus) };
              }
              if (
                p.stepStatus === "running" &&
                s.status === "running" &&
                s.id !== p.stepId
              ) {
                return { ...s, status: "done" as StepStatus };
              }
              return s;
            });
            const idx = next.steps.findIndex((s) => s.id === p.stepId);
            if (idx > 0 && p.stepStatus === "running") {
              for (let i = 0; i < idx; i++) {
                if (next.steps[i].status === "pending") {
                  next.steps[i] = { ...next.steps[i], status: "done" };
                }
              }
            }
          }
          return next;
        });
      },
    );

    const unlistenComplete = listen<BuildCompleteEvent>(
      "build-complete",
      (event) => {
        const c = event.payload;
        setBuildProgress((prev) => {
          if (c.success && c.result) {
            return {
              ...prev,
              phase: "success",
              percent: 100,
              currentMessage: "Paketet byggdes framgångsrikt.",
              result: c.result,
              error: null,
              steps: prev.steps.map((s) => ({
                ...s,
                status: s.status === "error" ? "error" : "done",
              })),
            };
          }
          if (c.error) {
            return {
              ...prev,
              phase: c.error.message.includes("cancelled")
                ? "cancelled"
                : "error",
              error: c.error,
              steps: prev.steps.map((s) =>
                s.id === c.error?.stepId
                  ? { ...s, status: "error" as StepStatus }
                  : s,
              ),
            };
          }
          return prev;
        });
      },
    );

    return () => {
      void unlistenProgress.then((fn) => fn());
      void unlistenComplete.then((fn) => fn());
    };
  }, [setBuildProgress]);
}
