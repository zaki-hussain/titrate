import { useEffect, useState } from "react";
import styles from "./CountdownOverlay.module.css";

interface CountdownOverlayProps {
  open: boolean;
  from?: number;
  label?: string;
  onComplete: () => void;
}

/** Full-screen countdown, so the first trial never catches you unprepared. */
export function CountdownOverlay({
  open,
  from = 3,
  label = "Get ready",
  onComplete,
}: CountdownOverlayProps) {
  const [remaining, setRemaining] = useState(from);

  useEffect(() => {
    if (!open) {
      setRemaining(from);
      return undefined;
    }

    setRemaining(from);
    const id = window.setInterval(() => {
      setRemaining((current) => {
        if (current <= 1) {
          window.clearInterval(id);
          onComplete();
          return 0;
        }
        return current - 1;
      });
    }, 1000);

    return () => window.clearInterval(id);
  }, [from, onComplete, open]);

  if (!open) {
    return null;
  }

  return (
    <div className={styles.overlay} role="status" aria-live="polite">
      <p className={styles.label}>{label}</p>
      <p className={styles.value}>{remaining > 0 ? remaining : "Go"}</p>
    </div>
  );
}
