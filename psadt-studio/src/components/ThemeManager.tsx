import { useEffect, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useSetup } from "../store/SetupContext";
import { getWindowsTheme, type WindowsThemeInfo } from "../services/tauriClient";

const PSADT_ACCENT = "#28A9E0";

/** Sync the native Windows 11 title bar with the app theme. */
async function syncNativeTitleBar(theme: "light" | "dark") {
  try {
    await getCurrentWindow().setTheme(theme);
  } catch {
    /* non-Tauri or unsupported platform — ignore */
  }
}

function resolveTheme(appearance: string, win: WindowsThemeInfo | null): "light" | "dark" {
  if (appearance === "dark") return "dark";
  if (appearance === "light") return "light";
  // System default: prefer the Windows registry value, fall back to media query.
  if (win?.available) {
    return win.appsUseLightTheme ? "light" : "dark";
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function clampChannel(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function parseHex(hex: string): { r: number; g: number; b: number } | null {
  const match = /^#?([0-9a-fA-F]{6})$/.exec(hex.trim());
  if (!match) return null;
  const int = parseInt(match[1], 16);
  return { r: (int >> 16) & 0xff, g: (int >> 8) & 0xff, b: int & 0xff };
}

function toHex({ r, g, b }: { r: number; g: number; b: number }): string {
  return `#${[r, g, b].map((c) => clampChannel(c).toString(16).padStart(2, "0")).join("")}`;
}

function adjust(hex: string, amount: number): string {
  const rgb = parseHex(hex);
  if (!rgb) return hex;
  return toHex({
    r: rgb.r + amount,
    g: rgb.g + amount,
    b: rgb.b + amount,
  });
}

function rgbaFrom(hex: string, alpha: number): string {
  const rgb = parseHex(hex);
  if (!rgb) return hex;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

function resolveAccent(
  accentMode: string,
  customAccent: string,
  win: WindowsThemeInfo | null,
): string {
  if (accentMode === "psadt") return PSADT_ACCENT;
  if (accentMode === "custom") return parseHex(customAccent) ? customAccent : PSADT_ACCENT;
  // windows
  if (win?.available && parseHex(win.accentColor)) return win.accentColor;
  return PSADT_ACCENT;
}

function applyAccent(theme: "light" | "dark", accent: string) {
  const root = document.documentElement.style;
  // In dark mode lighten the hover, in light mode darken it for Windows-like feel.
  const hover = theme === "dark" ? adjust(accent, 18) : adjust(accent, -18);
  root.setProperty("--app-accent", accent);
  root.setProperty("--app-accent-hover", hover);
  root.setProperty("--app-accent-soft", rgbaFrom(accent, theme === "dark" ? 0.18 : 0.12));
  root.setProperty("--app-accent-border", rgbaFrom(accent, theme === "dark" ? 0.5 : 0.4));
  root.setProperty("--app-focus-ring", rgbaFrom(accent, 0.45));
  // Keep legacy variables in sync so older components pick up the accent too.
  root.setProperty("--accent", accent);
  root.setProperty("--accent-hover", hover);
  root.setProperty("--border-focus", accent);
}

export function ThemeManager() {
  const { config } = useSetup();
  const appearance = config.appearance || "system";
  const accentMode = config.accentMode || "windows";
  const customAccent = config.customAccent || PSADT_ACCENT;
  const accentOnTitleBar = config.accentOnTitleBar !== false;
  const compactMode = Boolean(config.compactMode);

  const [winTheme, setWinTheme] = useState<WindowsThemeInfo | null>(null);
  const lastSignature = useRef<string>("");

  // Poll Windows theme + accent so changes apply without restart.
  useEffect(() => {
    let active = true;
    const poll = async () => {
      try {
        const info = await getWindowsTheme();
        if (active) setWinTheme(info);
      } catch {
        if (active) setWinTheme(null);
      }
    };
    void poll();
    const interval = window.setInterval(() => void poll(), 4000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  // Apply theme + accent whenever inputs change.
  useEffect(() => {
    const theme = resolveTheme(appearance, winTheme);
    const accent = resolveAccent(accentMode, customAccent, winTheme);
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.density = compactMode ? "compact" : "comfortable";
    document.documentElement.dataset.accentTitlebar = accentOnTitleBar ? "on" : "off";
    applyAccent(theme, accent);
    void syncNativeTitleBar(theme);

    lastSignature.current = `${theme}|${accent}`;
  }, [appearance, accentMode, customAccent, accentOnTitleBar, compactMode, winTheme]);

  // Live-follow OS media query in System Default mode (covers non-registry envs).
  useEffect(() => {
    if (appearance !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      const theme = resolveTheme("system", winTheme);
      const accent = resolveAccent(accentMode, customAccent, winTheme);
      document.documentElement.dataset.theme = theme;
      applyAccent(theme, accent);
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [appearance, accentMode, customAccent, winTheme]);

  return null;
}
