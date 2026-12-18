import styles from "./ProgressBar.module.css";

interface ProgressBarProps {
  /** 0–1. Values above 1 fill the track and switch to the "over" tone. */
  value: number;
  label?: string;
  /** Marks the point where the bar is considered complete. */
  tone?: "accent" | "success" | "warning";
  size?: "sm" | "md";
  className?: string;
}

export function ProgressBar({
  value,
  label,
  tone = "accent",
  size = "md",
  className,
}: ProgressBarProps) {
  const safeValue = Number.isFinite(value) ? Math.max(0, value) : 0;
  const isOver = safeValue > 1;
  const percent = Math.min(safeValue, 1) * 100;

  return (
    <div
      className={[styles.track, styles[size], className].filter(Boolean).join(" ")}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
      aria-label={label}
    >
      <div
        className={`${styles.fill} ${isOver ? styles.over : styles[tone]}`}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
