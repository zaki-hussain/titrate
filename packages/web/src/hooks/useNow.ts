import { useEffect, useState } from "react";

/**
 * Current time, re-rendering on an interval.
 *
 * Anything showing "next dose in 2h" or a now-marker on a chart goes stale
 * while the page sits open, which it does for most of the day in a PWA.
 */
export function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);

    // A phone suspends timers while backgrounded, so resync on return.
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        setNow(Date.now());
      }
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [intervalMs]);

  return now;
}
