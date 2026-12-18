import type { HTMLAttributes, ReactNode } from "react";
import styles from "./Card.module.css";

type CardPadding = "none" | "sm" | "md" | "lg";

interface CardProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "title"> {
  children: ReactNode;
  padding?: CardPadding;
  className?: string;
}

export function Card({
  children,
  padding = "md",
  className,
  ...rest
}: CardProps) {
  const isInteractive =
    typeof rest.onClick === "function" ||
    rest.role === "button" ||
    rest.tabIndex !== undefined;

  return (
    <div
      className={[
        styles.card,
        styles[`padding-${padding}`],
        isInteractive ? styles.interactive : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      {children}
    </div>
  );
}

interface CardHeaderProps {
  title: ReactNode;
  /** Short qualifier — a few words, not a sentence. */
  meta?: ReactNode;
  /** Buttons or links aligned to the trailing edge. */
  action?: ReactNode;
  className?: string;
}

export function CardHeader({ title, meta, action, className }: CardHeaderProps) {
  return (
    <div className={[styles.header, className].filter(Boolean).join(" ")}>
      <div className={styles.headerText}>
        <h3 className={styles.headerTitle}>{title}</h3>
        {meta ? <p className={styles.headerMeta}>{meta}</p> : null}
      </div>
      {action ? <div className={styles.headerAction}>{action}</div> : null}
    </div>
  );
}

/** Horizontal rule matched to card padding. */
export function CardDivider() {
  return <hr className={styles.divider} />;
}
