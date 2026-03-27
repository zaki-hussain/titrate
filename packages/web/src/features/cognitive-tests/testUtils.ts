import { createElement, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createEntry } from "@/db/operations";
import styles from "@/features/cognitive-tests/testUtils.module.css";
import type { CognitiveTestData } from "@/types/metrics";

export enum TestState {
  IDLE = "IDLE",
  INSTRUCTIONS = "INSTRUCTIONS",
  COUNTDOWN = "COUNTDOWN",
  RUNNING = "RUNNING",
  COMPLETED = "COMPLETED",
}

interface TestStateMachine {
  state: TestState;
  isRunning: boolean;
  canNavigate: boolean;
  transitionToInstructions: () => void;
  transitionToCountdown: () => void;
  transitionToRunning: () => void;
  transitionToCompleted: () => void;
  resetToIdle: () => void;
}

export function useTestStateMachine(initialState: TestState = TestState.IDLE): TestStateMachine {
  const [state, setState] = useState<TestState>(initialState);

  const transitionToInstructions = useCallback(() => {
    setState(TestState.INSTRUCTIONS);
  }, []);

  const transitionToCountdown = useCallback(() => {
    setState((current) => {
      if (current === TestState.INSTRUCTIONS || current === TestState.COUNTDOWN) {
        return TestState.COUNTDOWN;
      }
      return current;
    });
  }, []);

  const transitionToRunning = useCallback(() => {
    setState((current) => {
      if (current === TestState.COUNTDOWN || current === TestState.RUNNING) {
        return TestState.RUNNING;
      }
      return current;
    });
  }, []);

  const transitionToCompleted = useCallback(() => {
    setState((current) => {
      if (current === TestState.RUNNING || current === TestState.COMPLETED) {
        return TestState.COMPLETED;
      }
      return current;
    });
  }, []);

  const resetToIdle = useCallback(() => {
    setState(TestState.IDLE);
  }, []);

  useNavigationLock(state === TestState.RUNNING);

  return useMemo(
    () => ({
      state,
      isRunning: state === TestState.RUNNING,
      canNavigate: state !== TestState.RUNNING,
      transitionToInstructions,
      transitionToCountdown,
      transitionToRunning,
      transitionToCompleted,
      resetToIdle,
    }),
    [
      resetToIdle,
      state,
      transitionToCompleted,
      transitionToCountdown,
      transitionToInstructions,
      transitionToRunning,
    ],
  );
}

function useNavigationLock(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    const currentPath = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    const stateMarker = { testRunning: true, path: currentPath };
    window.history.pushState(stateMarker, "", currentPath);

    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };

    const onDocumentClick = (event: MouseEvent) => {
      if (event.defaultPrevented) {
        return;
      }

      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }

      const anchor = target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) {
        return;
      }

      if (anchor.target && anchor.target !== "_self") {
        return;
      }

      const destination = new URL(anchor.href, window.location.origin);
      const destinationPath = `${destination.pathname}${destination.search}${destination.hash}`;
      if (destinationPath === currentPath) {
        return;
      }

      event.preventDefault();
    };

    const onPopState = () => {
      window.history.pushState(stateMarker, "", currentPath);
    };

    window.addEventListener("beforeunload", onBeforeUnload);
    window.addEventListener("popstate", onPopState);
    document.addEventListener("click", onDocumentClick, true);

    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      window.removeEventListener("popstate", onPopState);
      document.removeEventListener("click", onDocumentClick, true);
    };
  }, [enabled]);
}

interface HighResTimer {
  start: () => number;
  now: () => number;
  elapsedMs: () => number;
  reset: () => void;
  getStartTime: () => number | null;
}

export function useHighResTimer(): HighResTimer {
  const startRef = useRef<number | null>(null);

  const start = useCallback(() => {
    const now = performance.now();
    startRef.current = now;
    return now;
  }, []);

  const now = useCallback(() => performance.now(), []);

  const elapsedMs = useCallback(() => {
    if (startRef.current === null) {
      return 0;
    }
    return performance.now() - startRef.current;
  }, []);

  const reset = useCallback(() => {
    startRef.current = null;
  }, []);

  const getStartTime = useCallback(() => startRef.current, []);

  return useMemo(
    () => ({ start, now, elapsedMs, reset, getStartTime }),
    [elapsedMs, getStartTime, now, reset, start],
  );
}

interface VisibilityGuardState {
  interrupted: boolean;
  invalidated: boolean;
  paused: boolean;
  hiddenCount: number;
  markTestStart: () => void;
  clearFlags: () => void;
}

interface VisibilityGuardOptions {
  invalidateAfterMs?: number;
}

export function useVisibilityGuard(options?: VisibilityGuardOptions): VisibilityGuardState {
  const invalidateAfterMs = options?.invalidateAfterMs ?? 5000;
  const hiddenAtRef = useRef<number | null>(null);
  const testStartedAtRef = useRef<number | null>(null);
  const [interrupted, setInterrupted] = useState(false);
  const [invalidated, setInvalidated] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hiddenCount, setHiddenCount] = useState(0);

  const markTestStart = useCallback(() => {
    testStartedAtRef.current = performance.now();
  }, []);

  const clearFlags = useCallback(() => {
    hiddenAtRef.current = null;
    testStartedAtRef.current = null;
    setInterrupted(false);
    setInvalidated(false);
    setPaused(false);
    setHiddenCount(0);
  }, []);

  useEffect(() => {
    const onVisibilityChange = () => {
      const now = performance.now();

      if (document.visibilityState === "hidden") {
        if (testStartedAtRef.current === null) {
          return;
        }
        hiddenAtRef.current = now;
        setHiddenCount((current) => current + 1);
        setPaused(true);
        return;
      }

      if (hiddenAtRef.current === null) {
        return;
      }

      const hiddenDuration = now - hiddenAtRef.current;
      hiddenAtRef.current = null;
      setInterrupted(true);
      setPaused(false);

      if (hiddenDuration > invalidateAfterMs) {
        setInvalidated(true);
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [invalidateAfterMs]);

  return useMemo(
    () => ({
      interrupted,
      invalidated,
      paused,
      hiddenCount,
      markTestStart,
      clearFlags,
    }),
    [clearFlags, hiddenCount, interrupted, invalidated, markTestStart, paused],
  );
}

export function zScore(p: number): number {
  if (p <= 0 || p >= 1) {
    throw new Error("p must be in (0, 1)");
  }

  if (p > 0.5) {
    return -zScore(1 - p);
  }

  const t = Math.sqrt(-2 * Math.log(p));
  const c0 = 2.515517;
  const c1 = 0.802853;
  const c2 = 0.010328;
  const d1 = 1.432788;
  const d2 = 0.189269;
  const d3 = 0.001308;

  return -(
    t -
    (c0 + c1 * t + c2 * t * t) / (1 + d1 * t + d2 * t * t + d3 * t * t * t)
  );
}

interface CountdownOverlayProps {
  open: boolean;
  from?: number;
  onComplete: () => void;
  label?: string;
}

export function CountdownOverlay({
  open,
  from = 3,
  onComplete,
  label = "Starting in",
}: CountdownOverlayProps) {
  const [remaining, setRemaining] = useState(from);

  useEffect(() => {
    if (!open) {
      setRemaining(from);
      return undefined;
    }

    setRemaining(from);
    const intervalId = window.setInterval(() => {
      setRemaining((current) => {
        if (current <= 1) {
          window.clearInterval(intervalId);
          onComplete();
          return 1;
        }
        return current - 1;
      });
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [from, onComplete, open]);

  if (!open) {
    return null;
  }

  return createElement(
    "div",
    { className: styles.countdownOverlay, role: "status", "aria-live": "polite" },
    createElement(
      "div",
      { className: styles.countdownContent },
      createElement("p", { className: styles.countdownLabel }, label),
      createElement("p", { className: styles.countdownValue }, String(remaining)),
    ),
  );
}

export async function saveCognitiveTestResult(
  result: CognitiveTestData,
  occurredAt = Date.now(),
): Promise<void> {
  await createEntry({
    type: "cognitive-test",
    occurredAt,
    data: { ...result },
  });
}
