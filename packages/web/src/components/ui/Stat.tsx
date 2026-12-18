import type { ReactNode } from "react";
import styles from "./Stat.module.css";

export type StatTone = "default" | "accent" | "success" | "warning" | "danger";

interface StatProps {
  label: string;
  value: ReactNode;
  /** Unit or short qualifier shown next to the value. */
  unit?: string;
  /** A few words at most: a timestamp or source. */
  meta?: string;
  tone?: StatTone;
  className?: string;
}

/** A single labelled figure. Use inside <StatGrid> or <StatList>. */
export function Stat({
  label,
  value,
  unit,
  meta,
  tone = "default",
  className,
}: StatProps) {
  return (
    <div className={[styles.stat, className].filter(Boolean).join(" ")}>
      <span className={styles.label}>{label}</span>
      <span className={`${styles.value} ${styles[tone]} tabular`}>
        {value}
        {unit ? <span className={styles.unit}>{unit}</span> : null}
      </span>
      {meta ? <span className={styles.meta}>{meta}</span> : null}
    </div>
  );
}

interface StatGridProps {
  /** Minimum column width before wrapping. */
  minWidth?: string;
  className?: string;
  children: ReactNode;
}

/** Auto-fitting grid of <Stat>s. */
export function StatGrid({
  minWidth = "7rem",
  className,
  children,
}: StatGridProps) {
  return (
    <div
      className={[styles.grid, className].filter(Boolean).join(" ")}
      style={{ "--stat-min-width": minWidth } as React.CSSProperties}
    >
      {children}
    </div>
  );
}

interface StatRowProps {
  label: string;
  value: ReactNode;
  meta?: string;
  /** Rendered at the trailing edge, after the value. */
  action?: ReactNode;
  className?: string;
}

/** A label/value pair on one line — for dense lists of readings. */
export function StatRow({ label, value, meta, action, className }: StatRowProps) {
  return (
    <div className={[styles.row, className].filter(Boolean).join(" ")}>
      <span className={styles.rowLabel}>{label}</span>
      <span className={styles.rowRight}>
        <span className={`${styles.rowValue} tabular`}>{value}</span>
        {meta ? <span className={styles.rowMeta}>{meta}</span> : null}
        {action}
      </span>
    </div>
  );
}

interface StatListProps {
  className?: string;
  children: ReactNode;
}

export function StatList({ className, children }: StatListProps) {
  return (
    <div className={[styles.list, className].filter(Boolean).join(" ")}>
      {children}
    </div>
  );
}
