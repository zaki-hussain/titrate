export interface AccentOption {
  name: string;
  value: string;
}

import { getSetting } from "@/db/operations";
import type { ThemeMode } from "@/types/settings";

const ACCENT_SETTING_KEY = "accentColor";
const THEME_SETTING_KEY = "theme";

export const ACCENT_PALETTE: AccentOption[] = [
  { name: "Steel Blue", value: "#6c8cbf" },
  { name: "Teal", value: "#5a9e8f" },
  { name: "Amber", value: "#c49a50" },
  { name: "Coral", value: "#c46060" },
  { name: "Lavender", value: "#8a7abf" },
  { name: "Sage", value: "#7a9a6c" },
];

interface RgbColor {
  red: number;
  green: number;
  blue: number;
}

export function applyAccentColor(hexColor: string): void {
  const rgb = hexToRgb(hexColor);
  if (!rgb) {
    return;
  }

  const hover = lightenColor(rgb, 0.1);
  const rootStyle = document.documentElement.style;
  rootStyle.setProperty("--color-accent", rgbToHex(rgb));
  rootStyle.setProperty("--color-accent-hover", rgbToHex(hover));
  rootStyle.setProperty("--color-accent-muted", toAlphaColor(rgb, 0.15));
  rootStyle.setProperty("--color-border-focus", rgbToHex(rgb));
}

type ResolvedTheme = "light" | "dark";

export function resolveThemeMode(mode: ThemeMode): ResolvedTheme {
  if (mode === "light" || mode === "dark") {
    return mode;
  }

  if (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: light)").matches
  ) {
    return "light";
  }

  // Dark remains the safe fallback when system preference cannot be detected.
  return "dark";
}

export function applyThemeMode(mode: ThemeMode): void {
  document.documentElement.setAttribute("data-theme", resolveThemeMode(mode));
}

function hexToRgb(hexColor: string): RgbColor | null {
  const trimmed = hexColor.trim();
  const normalized = trimmed.startsWith("#") ? trimmed.slice(1) : trimmed;
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) {
    return null;
  }

  return {
    red: Number.parseInt(normalized.slice(0, 2), 16),
    green: Number.parseInt(normalized.slice(2, 4), 16),
    blue: Number.parseInt(normalized.slice(4, 6), 16),
  };
}

function lightenColor(color: RgbColor, amount: number): RgbColor {
  return {
    red: Math.round(color.red + (255 - color.red) * amount),
    green: Math.round(color.green + (255 - color.green) * amount),
    blue: Math.round(color.blue + (255 - color.blue) * amount),
  };
}

function rgbToHex(color: RgbColor): string {
  return `#${toHexPair(color.red)}${toHexPair(color.green)}${toHexPair(color.blue)}`;
}

function toHexPair(channel: number): string {
  return Math.max(0, Math.min(255, channel)).toString(16).padStart(2, "0");
}

function toAlphaColor(color: RgbColor, alpha: number): string {
  return `rgba(${color.red}, ${color.green}, ${color.blue}, ${alpha})`;
}

export async function initializeStoredAccent(): Promise<void> {
  const storedAccent = await getSetting<string>(ACCENT_SETTING_KEY);
  if (storedAccent) {
    applyAccentColor(storedAccent);
  }
}

export async function initializeStoredTheme(): Promise<void> {
  const storedTheme = await getSetting<ThemeMode>(THEME_SETTING_KEY);
  applyThemeMode(storedTheme ?? "system");
}
