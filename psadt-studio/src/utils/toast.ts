export type ToastKind = "info" | "success" | "error" | "warn";

export function showToast(message: string, kind: ToastKind = "info"): void {
  const prefix =
    kind === "error"
      ? "Fel"
      : kind === "success"
        ? "Klart"
        : kind === "warn"
          ? "Obs"
          : "Info";
  console.log(`[PSADT Studio][${prefix}] ${message}`);
  window.dispatchEvent(
    new CustomEvent("psadt-studio-toast", {
      detail: { message, kind },
    }),
  );
}

export function logButtonClick(label: string): void {
  console.log(`[PSADT Studio][Button] ${label}`);
}
