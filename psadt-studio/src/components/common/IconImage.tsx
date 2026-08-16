import { readFile } from "@tauri-apps/plugin-fs";
import { useEffect, useState } from "react";

function mimeForPath(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".ico")) return "image/x-icon";
  return "image/png";
}

interface IconImageProps {
  path: string;
  alt?: string;
  width?: number;
  height?: number;
  className?: string;
  style?: React.CSSProperties;
  placeholder?: React.ReactNode;
}

export function IconImage({
  path,
  alt = "",
  width = 64,
  height = 64,
  className,
  style,
  placeholder,
}: IconImageProps) {
  const [src, setSrc] = useState<string | null>(null);
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    let objectUrl: string | null = null;
    let cancelled = false;
    setBroken(false);
    setSrc(null);

    void (async () => {
      try {
        const bytes = await readFile(path);
        const blob = new Blob([bytes], { type: mimeForPath(path) });
        objectUrl = URL.createObjectURL(blob);
        if (!cancelled) {
          setSrc(objectUrl);
        }
      } catch {
        if (!cancelled) {
          setBroken(true);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [path]);

  if (broken || !src) {
    return (
      <div
        className={className ?? "pkg-icon placeholder"}
        style={{ width, height, ...style }}
        title="Kunde inte visa ikon"
        aria-hidden={!alt}
      >
        {placeholder ?? "🖼"}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      width={width}
      height={height}
      style={style}
      onError={() => setBroken(true)}
    />
  );
}
