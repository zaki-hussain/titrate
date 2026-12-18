import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button, SegmentedControl, Stat, StatGrid } from "@/components/ui";
import type { ReactionTimeMode, ReactionTimeResult } from "@/types/metrics";
import { CountdownOverlay } from "./CountdownOverlay";
import styles from "./ReactionTimeTest.module.css";

export type ReactionTimeResultPayload = Omit<
  ReactionTimeResult,
  "durationMs" | "interrupted" | "platform" | "minutesSinceDose"
>;

interface ReactionTimeTestProps {
  paused: boolean;
  /** Reports when the participant is mid-test, so the runner can lock navigation. */
  onActiveChange?: (active: boolean) => void;
  onComplete: (payload: ReactionTimeResultPayload) => void;
}

type UiPhase = "setup" | "countdown" | "running" | "results";
type TrialPhase = "wait" | "stimulus" | "catch";
type Trial = { kind: "go"; direction: "left" | "right" } | { kind: "catch" };

/**
 * Parameters follow the 3-minute Psychomotor Vigilance Task (PVT-B).
 *
 * The block runs on a fixed clock rather than a fixed trial count, because
 * time on task itself drives the drop in vigilance: a session that ends after
 * a set number of trials is shorter on a good day, which flatters the result.
 */
const BLOCK_DURATION_MS = 3 * 60 * 1000;
const ISI_MIN_MS = 1000;
const ISI_MAX_MS = 4000;

/**
 * A response slower than this counts as a lapse of attention.
 *
 * The 10-minute task uses 500 ms; the short version lowers it to 355 ms so
 * lapses occur at a comparable rate in a third of the time. Touch input adds
 * latency of its own, so this is only meaningful against your own history on
 * the same device.
 */
const LAPSE_THRESHOLD_MS = 355;
/** Faster than a plausible reaction: anticipated rather than reactive. */
const ANTICIPATION_MS = 100;
/** No response by this point ends the trial and counts as a lapse. */
const TIMEOUT_MS = 3000;
/** Roughly one trial in eight, to discourage tapping to a rhythm. */
const CATCH_PROBABILITY = 0.12;

const MODE_OPTIONS = [
  { value: "simple" as const, label: "Simple" },
  { value: "choice" as const, label: "Choice" },
];

export function ReactionTimeTest({ paused, onActiveChange, onComplete }: ReactionTimeTestProps) {
  const [uiPhase, setUiPhase] = useState<UiPhase>("setup");

  const isActive = uiPhase === "countdown" || uiPhase === "running";
  useEffect(() => {
    onActiveChange?.(isActive);
  }, [isActive, onActiveChange]);
  const [mode, setMode] = useState<ReactionTimeMode>("simple");
  const [trial, setTrial] = useState<Trial | null>(null);
  const [trialPhase, setTrialPhase] = useState<TrialPhase>("wait");
  const [trialNumber, setTrialNumber] = useState(0);
  const [remainingMs, setRemainingMs] = useState(BLOCK_DURATION_MS);
  const [payload, setPayload] = useState<ReactionTimeResultPayload | null>(null);

  const accumulator = useRef(emptyAccumulator());
  const trialRef = useRef<Trial | null>(null);
  const trialPhaseRef = useRef<TrialPhase>("wait");
  const modeRef = useRef<ReactionTimeMode>("simple");
  const onsetRef = useRef<number | null>(null);
  const blockEndsAtRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const pausedRef = useRef(paused);
  const finishedRef = useRef(false);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const setPhase = useCallback((phase: TrialPhase) => {
    trialPhaseRef.current = phase;
    setTrialPhase(phase);
  }, []);

  const finish = useCallback(() => {
    if (finishedRef.current) {
      return;
    }
    finishedRef.current = true;
    clearTimer();
    setPayload(buildPayload(modeRef.current, accumulator.current));
    setUiPhase("results");
  }, [clearTimer]);

  /** Starts the next trial, or ends the block once the clock runs out. */
  const nextTrial = useCallback(() => {
    clearTimer();
    onsetRef.current = null;

    if (Date.now() >= blockEndsAtRef.current) {
      finish();
      return;
    }

    const next: Trial =
      Math.random() < CATCH_PROBABILITY
        ? { kind: "catch" }
        : { kind: "go", direction: Math.random() < 0.5 ? "left" : "right" };

    trialRef.current = next;
    setTrial(next);
    setTrialNumber((current) => current + 1);
    setPhase("wait");

    const isi = ISI_MIN_MS + Math.random() * (ISI_MAX_MS - ISI_MIN_MS);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      if (trialPhaseRef.current !== "wait") {
        return;
      }

      if (next.kind === "catch") {
        setPhase("catch");
        timerRef.current = window.setTimeout(() => {
          timerRef.current = null;
          if (trialPhaseRef.current === "catch") {
            accumulator.current.correctRejections += 1;
            nextTrial();
          }
        }, TIMEOUT_MS);
        return;
      }

      setPhase("stimulus");
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        if (trialPhaseRef.current === "stimulus") {
          accumulator.current.timeouts += 1;
          accumulator.current.lapses += 1;
          nextTrial();
        }
      }, TIMEOUT_MS);
    }, isi);
  }, [clearTimer, finish, setPhase]);

  // Onset is taken from the frame the stimulus is painted on, not from the
  // state update, so render latency is not counted as reaction time.
  useLayoutEffect(() => {
    if (trialPhase !== "stimulus") {
      onsetRef.current = null;
      return undefined;
    }
    const frame = window.requestAnimationFrame((timestamp) => {
      onsetRef.current = timestamp;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [trialPhase, trialNumber]);

  useEffect(() => {
    if (uiPhase !== "running") {
      return undefined;
    }
    const id = window.setInterval(() => {
      setRemainingMs(Math.max(0, blockEndsAtRef.current - Date.now()));
    }, 250);
    return () => window.clearInterval(id);
  }, [uiPhase]);

  useEffect(() => () => clearTimer(), [clearTimer]);

  const respond = useCallback(
    (timeStamp: number, side: "left" | "right" | null) => {
      if (pausedRef.current || uiPhase !== "running") {
        return;
      }

      const phase = trialPhaseRef.current;

      // Responded before anything appeared, or on a catch trial.
      if (phase === "wait" || phase === "catch") {
        accumulator.current.falseStarts += 1;
        nextTrial();
        return;
      }

      const current = trialRef.current;
      if (phase !== "stimulus" || current?.kind !== "go") {
        return;
      }

      const onset = onsetRef.current;
      if (onset === null) {
        // Responded within the frame the stimulus appeared.
        accumulator.current.anticipations += 1;
        nextTrial();
        return;
      }

      const rt = timeStamp - onset;
      if (rt < ANTICIPATION_MS) {
        accumulator.current.anticipations += 1;
        nextTrial();
        return;
      }

      if (modeRef.current === "choice") {
        if (side === null) {
          return;
        }
        if (side === current.direction) {
          accumulator.current.correct += 1;
        } else {
          accumulator.current.errors += 1;
        }
      }

      accumulator.current.rts.push(rt);
      if (rt >= LAPSE_THRESHOLD_MS) {
        accumulator.current.lapses += 1;
      }
      nextTrial();
    },
    [nextTrial, uiPhase],
  );

  useEffect(() => {
    if (uiPhase !== "running") {
      return undefined;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || pausedRef.current) {
        return;
      }

      if (modeRef.current === "simple") {
        if (event.key !== " " && event.key !== "Spacebar") {
          return;
        }
        event.preventDefault();
        respond(event.timeStamp, null);
        return;
      }

      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        respond(event.timeStamp, event.key === "ArrowLeft" ? "left" : "right");
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [respond, uiPhase]);

  const beginBlock = useCallback(() => {
    accumulator.current = emptyAccumulator();
    finishedRef.current = false;
    blockEndsAtRef.current = Date.now() + BLOCK_DURATION_MS;
    setRemainingMs(BLOCK_DURATION_MS);
    setTrialNumber(0);
    setPayload(null);
    setUiPhase("running");
    nextTrial();
  }, [nextTrial]);

  if (uiPhase === "setup") {
    return (
      <div className={styles.root}>
        <div className={styles.setup}>
          <SegmentedControl
            label="Mode"
            value={mode}
            options={MODE_OPTIONS}
            onChange={setMode}
            fullWidth
          />
          <ol className={styles.rules}>
            {mode === "simple" ? (
              <>
                <li>Tap anywhere, or press space, the moment the circle appears.</li>
                <li>Sometimes nothing appears — do not respond then.</li>
              </>
            ) : (
              <>
                <li>Tap the side the arrow points to, or use the arrow keys.</li>
                <li>Sometimes no arrow appears — do not respond then.</li>
              </>
            )}
            <li>Runs for three minutes.</li>
          </ol>
          <Button size="lg" fullWidth onClick={() => setUiPhase("countdown")}>
            Start
          </Button>
        </div>
      </div>
    );
  }

  if (uiPhase === "countdown") {
    return (
      <CountdownOverlay
        open
        label={mode === "simple" ? "Tap when it appears" : "Tap the arrow's side"}
        onComplete={beginBlock}
      />
    );
  }

  if (uiPhase === "results" && payload) {
    return (
      <div className={styles.root}>
        <div className={styles.results}>
          <StatGrid minWidth="7rem">
            <Stat
              label="Lapses"
              value={String(payload.lapseCount)}
              meta={`over ${LAPSE_THRESHOLD_MS} ms`}
              tone={payload.lapseCount > 0 ? "warning" : "success"}
            />
            <Stat label="Median" value={Math.round(payload.medianRtMs)} unit="ms" />
            <Stat
              label="Speed"
              value={(payload.meanInverseRt ?? 0).toFixed(2)}
              unit="/s"
            />
            <Stat
              label="Variability"
              value={Math.round(payload.cv * 100)}
              unit="%"
            />
            <Stat label="Trials" value={String(payload.validTrialCount)} />
            <Stat label="False starts" value={String(payload.falseAlarmCount)} />
            {payload.mode === "choice" ? (
              <Stat
                label="Accuracy"
                value={
                  payload.accuracy === undefined
                    ? "—"
                    : Math.round(payload.accuracy * 100)
                }
                unit={payload.accuracy === undefined ? undefined : "%"}
              />
            ) : null}
            <Stat
              label="Score"
              value={Math.round(payload.performanceScore ?? 0)}
              unit="/100"
            />
          </StatGrid>
          <Button size="lg" fullWidth onClick={() => onComplete(payload)}>
            Save result
          </Button>
        </div>
      </div>
    );
  }

  const showStimulus = trialPhase === "stimulus" && trial?.kind === "go";
  const seconds = Math.ceil(remainingMs / 1000);

  return (
    <div className={styles.root}>
      <div className={styles.statusBar}>
        <span className={styles.timer}>
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
        </span>
        <span className={styles.trialCount}>Trial {trialNumber}</span>
      </div>

      {paused ? (
        <p className={styles.paused} role="status">
          Paused while the tab is hidden
        </p>
      ) : null}

      <div
        className={styles.arena}
        onPointerDown={(event) => {
          if (mode !== "simple") {
            return;
          }
          event.preventDefault();
          respond(event.nativeEvent.timeStamp, null);
        }}
        role="presentation"
      >
        {mode === "choice" ? (
          <>
            <button
              type="button"
              aria-label="Respond left"
              className={`${styles.half} ${styles.halfLeft}`}
              onPointerDown={(event) => {
                event.preventDefault();
                event.stopPropagation();
                respond(event.nativeEvent.timeStamp, "left");
              }}
            />
            <button
              type="button"
              aria-label="Respond right"
              className={`${styles.half} ${styles.halfRight}`}
              onPointerDown={(event) => {
                event.preventDefault();
                event.stopPropagation();
                respond(event.nativeEvent.timeStamp, "right");
              }}
            />
          </>
        ) : null}

        <div className={styles.stimulusLayer}>
          {showStimulus ? (
            mode === "simple" ? (
              <span className={styles.circle} />
            ) : (
              <span className={styles.arrow} aria-hidden="true">
                {trial.direction === "left" ? "←" : "→"}
              </span>
            )
          ) : (
            <span className={styles.fixation} aria-hidden="true">
              +
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

interface Accumulator {
  rts: number[];
  lapses: number;
  anticipations: number;
  falseStarts: number;
  timeouts: number;
  correctRejections: number;
  correct: number;
  errors: number;
}

function emptyAccumulator(): Accumulator {
  return {
    rts: [],
    lapses: 0,
    anticipations: 0,
    falseStarts: 0,
    timeouts: 0,
    correctRejections: 0,
    correct: 0,
    errors: 0,
  };
}

function buildPayload(
  mode: ReactionTimeMode,
  accumulator: Accumulator,
): ReactionTimeResultPayload {
  const rts = accumulator.rts;
  const sorted = [...rts].sort((left, right) => left - right);
  const choiceTotal = accumulator.correct + accumulator.errors;
  const stimuli = rts.length + accumulator.timeouts + accumulator.falseStarts;

  return {
    testType: "reaction_time",
    mode,
    medianRtMs: median(sorted),
    meanRtMs: mean(rts),
    sdRtMs: standardDeviation(rts),
    cv: coefficientOfVariation(rts),
    fastestRtMs: sorted[0] ?? 0,
    slowestRtMs: sorted[sorted.length - 1] ?? 0,
    validTrialCount: rts.length,
    anticipationCount: accumulator.anticipations,
    lapseCount: accumulator.lapses,
    falseAlarmCount: accumulator.falseStarts,
    accuracy:
      mode === "choice" && choiceTotal > 0
        ? accumulator.correct / choiceTotal
        : undefined,
    trialRts: rts,
    meanInverseRt: meanInverse(rts),
    slowestDecileInverseRt: meanInverse(slowestDecile(sorted)),
    lapseThresholdMs: LAPSE_THRESHOLD_MS,
    performanceScore:
      stimuli > 0
        ? 100 * (1 - (accumulator.lapses + accumulator.falseStarts) / stimuli)
        : 0,
  };
}

/**
 * Mean of 1000/RT, in responses per second.
 *
 * Averaging speed rather than time stops a handful of very slow trials from
 * dominating the figure, so it describes the whole distribution.
 */
function meanInverse(rts: number[]): number {
  if (rts.length === 0) {
    return 0;
  }
  return mean(rts.map((rt) => 1000 / rt));
}

function slowestDecile(sortedRts: number[]): number[] {
  if (sortedRts.length === 0) {
    return [];
  }
  const count = Math.max(1, Math.round(sortedRts.length * 0.1));
  return sortedRts.slice(-count);
}

function median(sortedValues: number[]): number {
  if (sortedValues.length === 0) {
    return 0;
  }
  const middle = Math.floor(sortedValues.length / 2);
  return sortedValues.length % 2 === 1
    ? sortedValues[middle]!
    : (sortedValues[middle - 1]! + sortedValues[middle]!) / 2;
}

function mean(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function standardDeviation(values: number[]): number {
  if (values.length < 2) {
    return 0;
  }
  const average = mean(values);
  const variance =
    values.reduce((sum, value) => sum + (value - average) ** 2, 0) /
    (values.length - 1);
  return Math.sqrt(variance);
}

function coefficientOfVariation(values: number[]): number {
  const average = mean(values);
  return average > 0 ? standardDeviation(values) / average : 0;
}
