/**
 * Recharts takes these as inline style objects, so they cannot live in a CSS
 * module. They were duplicated verbatim in Chart.tsx and TrendsPage.
 */
export const axisTickStyle = {
  fill: "var(--color-text-muted)",
  fontSize: "var(--font-size-xs)",
};

export const tooltipStyle = {
  backgroundColor: "var(--color-bg-elevated)",
  border: "1px solid var(--color-border)",
  borderRadius: "var(--radius-sm)",
  color: "var(--color-text-primary)",
};

export const tooltipLabelStyle = {
  color: "var(--color-text-secondary)",
  fontSize: "var(--font-size-xs)",
  lineHeight: "var(--line-height-tight)",
};

/** Reads a numeric CSS custom property, for props Recharts wants as numbers. */
export function getCssNumber(variableName: string): number {
  if (typeof window === "undefined") {
    return 0;
  }

  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue(variableName)
    .trim();
  const parsed = Number.parseFloat(raw);
  return Number.isFinite(parsed) ? parsed : 0;
}
