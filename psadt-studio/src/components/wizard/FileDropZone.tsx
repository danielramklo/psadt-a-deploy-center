import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { showToast } from "../../utils/toast";

interface Props {
  label: string;
  hint: string;
  acceptLabel?: string;
  onFiles: (paths: string[]) => void;
  children?: ReactNode;
  /** When false, ignore window-level Tauri drops (e.g. multiple zones on one page). */
  acceptDrops?: boolean;
}

export function FileDropZone({
  label,
  hint,
  onFiles,
  children,
  acceptDrops = true,
}: Props) {
  const [active, setActive] = useState(false);
  const onFilesRef = useRef(onFiles);
  const acceptRef = useRef(acceptDrops);

  onFilesRef.current = onFiles;
  acceptRef.current = acceptDrops;

  useEffect(() => {
    if (!isTauri()) return;

    let cancelled = false;
    let unlisten: (() => void) | undefined;

    void getCurrentWindow()
      .onDragDropEvent((event) => {
        if (!acceptRef.current) return;

        const payload = event.payload;
        switch (payload.type) {
          case "enter":
          case "over":
            setActive(true);
            break;
          case "leave":
            setActive(false);
            break;
          case "drop": {
            setActive(false);
            const paths = payload.paths ?? [];
            if (paths.length > 0) {
              onFilesRef.current(paths);
            } else {
              showToast(
                "Kunde inte läsa filsökväg. Prova Bläddra-knappen.",
                "warn",
              );
            }
            break;
          }
        }
      })
      .then((fn) => {
        if (cancelled) {
          fn();
        } else {
          unlisten = fn;
        }
      })
      .catch((err) => {
        console.error("[FileDropZone] onDragDropEvent failed:", err);
      });

    return () => {
      cancelled = true;
      unlisten?.();
      setActive(false);
    };
  }, []);

  /** HTML5 fallback when running `npm run dev` in a browser (not Tauri). */
  const handleDrop = (e: React.DragEvent) => {
    if (isTauri()) {
      e.preventDefault();
      return;
    }
    e.preventDefault();
    setActive(false);
    const paths: string[] = [];
    for (let i = 0; i < e.dataTransfer.files.length; i++) {
      const f = e.dataTransfer.files[i];
      const p = (f as File & { path?: string }).path;
      if (p) paths.push(p);
    }
    if (paths.length) {
      onFiles(paths);
    } else {
      showToast("Släpp fungerar endast i PSADT Studio-appen, inte i webbläsaren.", "warn");
    }
  };

  return (
    <div
      className={`file-drop-zone ${active ? "active" : ""}`}
      onDragOver={(e) => {
        if (!isTauri()) {
          e.preventDefault();
          setActive(true);
        }
      }}
      onDragLeave={() => {
        if (!isTauri()) setActive(false);
      }}
      onDrop={handleDrop}
    >
      <p className="drop-title">{label}</p>
      <p className="drop-hint">{hint}</p>
      {children}
    </div>
  );
}
