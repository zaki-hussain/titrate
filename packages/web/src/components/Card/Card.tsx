import type { HTMLAttributes, ReactNode } from "react";
import styles from "./Card.module.css";

interface CardProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className, ...rest }: CardProps) {
  const isInteractive =
    typeof rest.onClick === "function" ||
    rest.role === "button" ||
    rest.tabIndex !== undefined;

  return (
    <div
      className={[styles.card, isInteractive ? styles.interactive : "", className]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      {children}
    </div>
  );
}
