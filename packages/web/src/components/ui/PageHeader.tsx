import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import styles from "./PageHeader.module.css";

interface PageHeaderProps {
  title: string;
  /** A few words — a date, a count. Never a paragraph. */
  meta?: ReactNode;
  /** Buttons aligned to the trailing edge of the title. */
  action?: ReactNode;
  /** Shows a back link above the title. */
  backTo?: string;
  /** Use instead of backTo when the way back is history, not a fixed route. */
  onBack?: () => void;
  backLabel?: string;
  className?: string;
}

export function PageHeader({
  title,
  meta,
  action,
  backTo,
  onBack,
  backLabel = "Back",
  className,
}: PageHeaderProps) {
  return (
    <header
      className={[styles.header, backTo || onBack ? undefined : styles.topLevel, className]
        .filter(Boolean)
        .join(" ")}
    >
      {backTo ? (
        <Link className={styles.back} to={backTo}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>{backLabel}</span>
        </Link>
      ) : onBack ? (
        <button type="button" className={styles.back} onClick={onBack}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>{backLabel}</span>
        </button>
      ) : null}
      <div className={styles.titleRow}>
        <div className={styles.titleBlock}>
          <h1 className={styles.title}>{title}</h1>
          {meta ? <p className={styles.meta}>{meta}</p> : null}
        </div>
        {action ? <div className={styles.action}>{action}</div> : null}
      </div>
    </header>
  );
}
