import type { ReactNode } from "react";
import styles from "./controls.module.css";

interface FieldProps {
  label: string;
  htmlFor?: string;
  /** Two or three words at most — a unit, a range, or "optional". */
  hint?: string;
  error?: string;
  errorId?: string;
  className?: string;
  children: ReactNode;
}

/**
 * Label + control + error shell shared by every form control, so spacing and
 * error presentation stay identical across the app.
 */
export function Field({
  label,
  htmlFor,
  hint,
  error,
  errorId,
  className,
  children,
}: FieldProps) {
  return (
    <div className={[styles.field, className].filter(Boolean).join(" ")}>
      <div className={styles.labelRow}>
        <label className={styles.label} htmlFor={htmlFor}>
          {label}
        </label>
        {hint ? <span className={styles.hint}>{hint}</span> : null}
      </div>
      {children}
      {error ? (
        <p id={errorId} className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface FieldRowProps {
  className?: string;
  children: ReactNode;
}

/** Lays two controls side by side on wider screens, stacked on narrow ones. */
export function FieldRow({ className, children }: FieldRowProps) {
  return (
    <div className={[styles.row, className].filter(Boolean).join(" ")}>
      {children}
    </div>
  );
}
