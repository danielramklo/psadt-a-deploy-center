import { useEffect, useState } from "react";
import type { ToastKind } from "../../utils/toast";

interface ToastState {
  message: string;
  kind: ToastKind;
}

export function ToastHost() {
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<ToastState>).detail;
      setToast(detail);
      window.setTimeout(() => setToast(null), 4000);
    };
    window.addEventListener("psadt-studio-toast", handler);
    return () => window.removeEventListener("psadt-studio-toast", handler);
  }, []);

  if (!toast) return null;

  return (
    <div className={`toast-host toast-${toast.kind}`} role="status">
      {toast.message}
    </div>
  );
}
