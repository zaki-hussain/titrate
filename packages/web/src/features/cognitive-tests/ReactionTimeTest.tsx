import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/Button/Button";
import type { ReactionTimeMode, ReactionTimeResult } from "@/types/metrics";
import styles from "./ReactionTimeTest.module.css";

export type ReactionTimeResultPayload = Omit<
  ReactionTimeResult,
  "durationMs" | "interrupted"
>;

interface ReactionTimeTestProps {
  paused: boolean;
  onComplete: (payload: ReactionTimeResultPayload) => void;
}

type UiPhase = "setup" | "running" | "results";

type SimpleTrial = { kind: "go" } | { kind: "catch" };
type ChoiceTrial = { kind: "go"; direction: "left" | "right" } | { kind: "catch" };

type TrialPhase = "isi" | "stimulus" | "catchWait";

const SIMPLE_GO_N = 25;
const SIMPLE_CATCH_N = 5;
const CHOICE_GO_N = 40;
const CHOICE_CATCH_N = 5;

const SIMPLE_ANT_MS = 100;
const SIMPLE_LAPSE_MS = 1500;
const CHOICE_ANT_MS = 150;
const CHOICE_LAPSE_MS = 2000;

function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = out[i];
    out[i] = out[j]!;
    out[j] = tmp!;
  }
  return out;
}

function buildSimplePlan(): SimpleTrial[] {
  return shuffle([
    ...Array.from({ length: SIMPLE_GO_N }, () => ({ kind: "go" as const })),
    ...Array.from({ length: SIMPLE_CATCH_N }, () => ({ kind: "catch" as const })),
  ]);
}

function buildChoicePlan(): ChoiceTrial[] {
  const go: ChoiceTrial[] = Array.from({ length: CHOICE_GO_N }, () => ({
    kind: "go" as const,
    direction: Math.random() < 0.5 ? "left" : "right",
  }));
  const catchTrials: ChoiceTrial[] = Array.from({ length: CHOICE_CATCH_N }, () => ({
    kind: "catch" as const,
  }));
  return shuffle([...go, ...catchTrials]);
}

function median(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid]!;
  }
  return (sorted[mid - 1]! + sorted[mid]!) / 2;
}

function mean(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  return values.reduce((acc, v) => acc + v, 0) / values.length;
}

function sampleSd(values: number[]): number {
  if (values.length < 2) {
    return 0;
  }
  const m = mean(values);
  const variance =
    values.reduce((acc, v) => acc + (v - m) * (v - m), 0) / (values.length - 1);
  return Math.sqrt(variance);
}

function coefficientOfVariation(values: number[]): number {
  const m = mean(values);
  if (m <= 0) {
    return 0;
  }
  return sampleSd(values) / m;
}

interface Accumulator {
  trialRts: number[];
  anticipationCount: number;
  lapseCount: number;
  falseAlarmCount: number;
  correctCount: number;
  errorCount: number;
}

function emptyAccum(): Accumulator {
  return {
    trialRts: [],
    anticipationCount: 0,
    lapseCount: 0,
    falseAlarmCount: 0,
    correctCount: 0,
    errorCount: 0,
  };
}

function buildPayload(mode: ReactionTimeMode, accum: Accumulator): ReactionTimeResultPayload {
  const rts = accum.trialRts;
  const sorted = [...rts].sort((a, b) => a - b);
  const m = mean(rts);
  const sd = sampleSd(rts);
  const denom = accum.correctCount + accum.errorCount;
  return {
    testType: "reaction_time",
    mode,
    medianRtMs: median(rts),
    meanRtMs: m,
    sdRtMs: sd,
    cv: coefficientOfVariation(rts),
    fastestRtMs: sorted.length > 0 ? sorted[0]! : 0,
    slowestRtMs: sorted.length > 0 ? sorted[sorted.length - 1]! : 0,
    validTrialCount: rts.length,
    anticipationCount: accum.anticipationCount,
    lapseCount: accum.lapseCount,
    falseAlarmCount: accum.falseAlarmCount,
    accuracy:
      mode === "choice" && denom > 0 ? accum.correctCount / denom : undefined,
    trialRts: rts,
  };
}

function pointerSide(clientX: number): "left" | "right" {
  return clientX < window.innerWidth / 2 ? "left" : "right";
}

export function ReactionTimeTest({ paused, onComplete }: ReactionTimeTestProps) {
  const [uiPhase, setUiPhase] = useState<UiPhase>("setup");
  const [mode, setMode] = useState<ReactionTimeMode>("simple");
  const [trials, setTrials] = useState<(SimpleTrial | ChoiceTrial)[]>([]);
  const [trialIndex, setTrialIndex] = useState(0);
  const [trialPhase, setTrialPhase] = useState<TrialPhase>("isi");
  const [payload, setPayload] = useState<ReactionTimeResultPayload | null>(null);
  const [choiceErrorCount, setChoiceErrorCount] = useState(0);

  const accumRef = useRef<Accumulator>(emptyAccum());
  const trialsRef = useRef<(SimpleTrial | ChoiceTrial)[]>([]);
  const trialIndexRef = useRef(0);
  const trialPhaseRef = useRef<TrialPhase>("isi");
  const modeRef = useRef<ReactionTimeMode>("simple");
  const onsetRef = useRef<number | null>(null);
  const lapseTimerRef = useRef<number | null>(null);
  const catchTimerRef = useRef<number | null>(null);
  const pausedRef = useRef(paused);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    trialsRef.current = trials;
  }, [trials]);

  useEffect(() => {
    trialIndexRef.current = trialIndex;
  }, [trialIndex]);

  useEffect(() => {
    trialPhaseRef.current = trialPhase;
  }, [trialPhase]);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  const clearLapseTimer = useCallback(() => {
    if (lapseTimerRef.current !== null) {
      window.clearTimeout(lapseTimerRef.current);
      lapseTimerRef.current = null;
    }
  }, []);

  const clearCatchTimer = useCallback(() => {
    if (catchTimerRef.current !== null) {
      window.clearTimeout(catchTimerRef.current);
      catchTimerRef.current = null;
    }
  }, []);

  const clearTimers = useCallback(() => {
    clearLapseTimer();
    clearCatchTimer();
  }, [clearCatchTimer, clearLapseTimer]);

  const goToResults = useCallback(() => {
    clearTimers();
    setChoiceErrorCount(accumRef.current.errorCount);
    const built = buildPayload(modeRef.current, accumRef.current);
    setPayload(built);
    setUiPhase("results");
  }, [clearTimers]);

  useEffect(() => {
    return () => {
      clearTimers();
    };
  }, [clearTimers]);

  const advanceAfterTrial = useCallback(() => {
    clearTimers();
    onsetRef.current = null;
    const nextIndex = trialIndexRef.current + 1;
    if (nextIndex >= trialsRef.current.length) {
      goToResults();
      return;
    }
    trialIndexRef.current = nextIndex;
    setTrialIndex(nextIndex);
    trialPhaseRef.current = "isi";
    setTrialPhase("isi");
  }, [clearTimers, goToResults]);

  const scheduleLapseTimeout = useCallback(() => {
    clearLapseTimer();
    const m = modeRef.current;
    const lapseMs = m === "simple" ? SIMPLE_LAPSE_MS : CHOICE_LAPSE_MS;
    lapseTimerRef.current = window.setTimeout(() => {
      lapseTimerRef.current = null;
      if (trialPhaseRef.current !== "stimulus") {
        return;
      }
      accumRef.current.lapseCount += 1;
      advanceAfterTrial();
    }, lapseMs);
  }, [advanceAfterTrial, clearLapseTimer]);

  const scheduleCatchTimeout = useCallback(() => {
    clearCatchTimer();
    const m = modeRef.current;
    const maxWait = m === "simple" ? SIMPLE_LAPSE_MS : CHOICE_LAPSE_MS;
    catchTimerRef.current = window.setTimeout(() => {
      catchTimerRef.current = null;
      if (trialPhaseRef.current !== "catchWait") {
        return;
      }
      advanceAfterTrial();
    }, maxWait);
  }, [advanceAfterTrial, clearCatchTimer]);

  const finishIsi = useCallback(() => {
    const i = trialIndexRef.current;
    const trial = trialsRef.current[i];
    if (!trial) {
      return;
    }

    if (trial.kind === "go") {
      trialPhaseRef.current = "stimulus";
      setTrialPhase("stimulus");
      scheduleLapseTimeout();
      return;
    }

    trialPhaseRef.current = "catchWait";
    setTrialPhase("catchWait");
    scheduleCatchTimeout();
  }, [scheduleCatchTimeout, scheduleLapseTimeout]);

  useEffect(() => {
    if (uiPhase !== "running" || trialPhase !== "isi") {
      return undefined;
    }
    const indexAtStart = trialIndex;
    const isiMs = 1000 + Math.random() * 3000;
    const id = window.setTimeout(() => {
      if (trialIndexRef.current !== indexAtStart || trialPhaseRef.current !== "isi") {
        return;
      }
      finishIsi();
    }, isiMs);
    return () => {
      window.clearTimeout(id);
    };
  }, [uiPhase, trialPhase, trialIndex, finishIsi]);

  useLayoutEffect(() => {
    if (trialPhase !== "stimulus") {
      onsetRef.current = null;
      return undefined;
    }
    const id = window.requestAnimationFrame((ts) => {
      onsetRef.current = ts;
    });
    return () => {
      window.cancelAnimationFrame(id);
    };
  }, [trialPhase, trialIndex]);

  const handleEarlyResponse = useCallback(() => {
    if (pausedRef.current || uiPhase !== "running" || trialPhaseRef.current !== "isi") {
      return;
    }
    const trial = trialsRef.current[trialIndexRef.current];
    if (!trial) {
      return;
    }
    if (trial.kind === "catch") {
      accumRef.current.falseAlarmCount += 1;
    } else {
      accumRef.current.anticipationCount += 1;
    }
    advanceAfterTrial();
  }, [advanceAfterTrial, uiPhase]);

  const handleCatchResponse = useCallback(() => {
    if (pausedRef.current || trialPhaseRef.current !== "catchWait") {
      return;
    }
    clearCatchTimer();
    accumRef.current.falseAlarmCount += 1;
    advanceAfterTrial();
  }, [advanceAfterTrial, clearCatchTimer]);

  const resolveChoiceSide = useCallback(
    (ev: PointerEvent | KeyboardEvent): "left" | "right" | null => {
      if (ev instanceof PointerEvent) {
        return pointerSide(ev.clientX);
      }
      if (ev instanceof KeyboardEvent) {
        if (ev.key === "ArrowLeft") {
          return "left";
        }
        if (ev.key === "ArrowRight") {
          return "right";
        }
      }
      return null;
    },
    [],
  );

  const recordGoStimulusResponse = useCallback(
    (timeStamp: number, choiceSide: "left" | "right" | null) => {
      if (pausedRef.current || trialPhaseRef.current !== "stimulus") {
        return;
      }
      const trial = trialsRef.current[trialIndexRef.current];
      if (!trial || trial.kind !== "go") {
        return;
      }

      const m = modeRef.current;
      clearLapseTimer();

      const onset = onsetRef.current;
      if (onset === null) {
        accumRef.current.anticipationCount += 1;
        advanceAfterTrial();
        return;
      }

      const rt = timeStamp - onset;
      const ant = m === "simple" ? SIMPLE_ANT_MS : CHOICE_ANT_MS;
      const lapse = m === "simple" ? SIMPLE_LAPSE_MS : CHOICE_LAPSE_MS;

      if (rt < ant) {
        accumRef.current.anticipationCount += 1;
        advanceAfterTrial();
        return;
      }

      if (rt > lapse) {
        accumRef.current.lapseCount += 1;
        advanceAfterTrial();
        return;
      }

      if (m === "simple") {
        accumRef.current.trialRts.push(rt);
        advanceAfterTrial();
        return;
      }

      if (choiceSide === null) {
        return;
      }
      if (!("direction" in trial)) {
        return;
      }
      accumRef.current.trialRts.push(rt);
      if (choiceSide === trial.direction) {
        accumRef.current.correctCount += 1;
      } else {
        accumRef.current.errorCount += 1;
      }
      advanceAfterTrial();
    },
    [advanceAfterTrial, clearLapseTimer],
  );

  const handleStimulusResponse = useCallback(
    (ev: PointerEvent | KeyboardEvent) => {
      const m = modeRef.current;
      if (m === "simple") {
        if (ev instanceof KeyboardEvent && ev.key !== " " && ev.key !== "Spacebar") {
          return;
        }
      } else if (resolveChoiceSide(ev) === null) {
        return;
      }

      if (ev instanceof KeyboardEvent && ev.repeat) {
        return;
      }

      const side = m === "choice" ? resolveChoiceSide(ev) : null;
      recordGoStimulusResponse(ev.timeStamp, side);
    },
    [recordGoStimulusResponse, resolveChoiceSide],
  );

  useEffect(() => {
    if (uiPhase !== "running") {
      return undefined;
    }

    const onKeyDown = (ev: KeyboardEvent) => {
      if (pausedRef.current) {
        return;
      }
      if (trialPhaseRef.current === "isi") {
        if (modeRef.current === "simple") {
          if (ev.key === " " || ev.key === "Spacebar") {
            ev.preventDefault();
            handleEarlyResponse();
          }
        } else if (ev.key === "ArrowLeft" || ev.key === "ArrowRight") {
          ev.preventDefault();
          handleEarlyResponse();
        }
        return;
      }
      if (trialPhaseRef.current === "catchWait") {
        if (modeRef.current === "simple") {
          if (ev.key === " " || ev.key === "Spacebar") {
            ev.preventDefault();
            handleCatchResponse();
          }
        } else if (ev.key === "ArrowLeft" || ev.key === "ArrowRight") {
          ev.preventDefault();
          handleCatchResponse();
        }
        return;
      }
      if (trialPhaseRef.current === "stimulus") {
        if (modeRef.current === "simple") {
          if (ev.key === " " || ev.key === "Spacebar") {
            ev.preventDefault();
            handleStimulusResponse(ev);
          }
        } else if (ev.key === "ArrowLeft" || ev.key === "ArrowRight") {
          ev.preventDefault();
          handleStimulusResponse(ev);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [handleCatchResponse, handleEarlyResponse, handleStimulusResponse, uiPhase]);

  const onArenaPointerDown = (ev: React.PointerEvent<HTMLDivElement>) => {
    if (paused) {
      return;
    }
    if (uiPhase !== "running") {
      return;
    }
    if (trialPhaseRef.current === "isi") {
      handleEarlyResponse();
      return;
    }
    if (trialPhaseRef.current === "catchWait") {
      handleCatchResponse();
      return;
    }
    if (trialPhaseRef.current === "stimulus") {
      recordGoStimulusResponse(ev.nativeEvent.timeStamp, null);
    }
  };

  const onHalfPointerDown = (ev: React.PointerEvent<HTMLButtonElement>, half: "left" | "right") => {
    ev.stopPropagation();
    if (paused) {
      return;
    }
    if (uiPhase !== "running" || mode !== "choice") {
      return;
    }
    const ne = ev.nativeEvent;
    if (trialPhaseRef.current === "isi") {
      handleEarlyResponse();
      return;
    }
    if (trialPhaseRef.current === "catchWait") {
      handleCatchResponse();
      return;
    }
    if (trialPhaseRef.current === "stimulus") {
      recordGoStimulusResponse(ne.timeStamp, half);
    }
  };

  const startBlock = () => {
    setPayload(null);
    accumRef.current = emptyAccum();
    const plan = mode === "simple" ? buildSimplePlan() : buildChoicePlan();
    trialsRef.current = plan;
    setTrials(plan);
    trialIndexRef.current = 0;
    setTrialIndex(0);
    trialPhaseRef.current = "isi";
    setTrialPhase("isi");
    setUiPhase("running");
  };

  const finishAndSave = () => {
    if (payload) {
      onComplete(payload);
    }
  };

  const currentTrial = trials[trialIndex];

  if (uiPhase === "setup") {
    return (
      <div className={styles.root}>
        <div className={styles.setup}>
          <p className={styles.hint}>Choose mode, then start the block.</p>
          <div className={styles.modeRow} role="group" aria-label="Reaction time mode">
            <button
              type="button"
              className={`${styles.modeButton} ${mode === "simple" ? styles.modeButtonActive : ""}`}
              onClick={() => setMode("simple")}
            >
              Simple RT
            </button>
            <button
              type="button"
              className={`${styles.modeButton} ${mode === "choice" ? styles.modeButtonActive : ""}`}
              onClick={() => setMode("choice")}
            >
              Choice RT
            </button>
          </div>
          <p className={styles.hint}>
            {mode === "simple"
              ? "Tap or press Space when the green circle appears. Do not respond on catch trials (no circle)."
              : "Tap the matching side or use arrow keys (← →). Do not respond when no arrow appears."}
          </p>
          <Button onClick={startBlock}>Begin block</Button>
        </div>
      </div>
    );
  }

  if (uiPhase === "results" && payload) {
    return (
      <div className={styles.root}>
        <div className={styles.results}>
          <h3 className={styles.resultsTitle}>Results</h3>
          <div className={styles.statGrid}>
            <div className={styles.stat}>
              <span className={styles.statLabel}>Median RT</span>
              <span className={styles.statValue}>{payload.medianRtMs.toFixed(1)} ms</span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statLabel}>Mean RT</span>
              <span className={styles.statValue}>{payload.meanRtMs.toFixed(1)} ms</span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statLabel}>SD</span>
              <span className={styles.statValue}>{payload.sdRtMs.toFixed(1)} ms</span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statLabel}>CV</span>
              <span className={styles.statValue}>{payload.cv.toFixed(3)}</span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statLabel}>Fastest</span>
              <span className={styles.statValue}>{payload.fastestRtMs.toFixed(1)} ms</span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statLabel}>Slowest</span>
              <span className={styles.statValue}>{payload.slowestRtMs.toFixed(1)} ms</span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statLabel}>Valid trials</span>
              <span className={styles.statValue}>{String(payload.validTrialCount)}</span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statLabel}>Anticipation</span>
              <span className={styles.statValue}>{String(payload.anticipationCount)}</span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statLabel}>Lapse</span>
              <span className={styles.statValue}>{String(payload.lapseCount)}</span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statLabel}>False alarms</span>
              <span className={styles.statValue}>{String(payload.falseAlarmCount)}</span>
            </div>
            {payload.mode === "choice" ? (
              <>
                <div className={styles.stat}>
                  <span className={styles.statLabel}>Accuracy</span>
                  <span className={styles.statValue}>
                    {payload.accuracy !== undefined
                      ? `${(payload.accuracy * 100).toFixed(1)}%`
                      : "—"}
                  </span>
                </div>
                <div className={styles.stat}>
                  <span className={styles.statLabel}>Errors (wrong side)</span>
                  <span className={styles.statValue}>{String(choiceErrorCount)}</span>
                </div>
              </>
            ) : null}
          </div>
          <div className={styles.actions}>
            <Button onClick={finishAndSave}>Save and finish</Button>
          </div>
        </div>
      </div>
    );
  }

  const showFixation = trialPhase === "isi" || trialPhase === "catchWait";
  const showStimulus =
    trialPhase === "stimulus" && currentTrial?.kind === "go";
  const choiceDir =
    mode === "choice" && currentTrial?.kind === "go" && "direction" in currentTrial
      ? currentTrial.direction
      : null;

  return (
    <div className={styles.root}>
      {paused ? (
        <div className={styles.pausedBanner} role="status">
          Paused — tab not visible. Timers may be affected; results stay flagged if you hid the tab.
        </div>
      ) : null}
      <p className={styles.progress}>
        Trial {Math.min(trialIndex + 1, trials.length)} / {trials.length}
      </p>
      <div
        className={`${styles.arena} ${mode === "choice" ? styles.arenaChoice : ""}`}
        onPointerDown={mode === "simple" ? onArenaPointerDown : undefined}
        role="presentation"
      >
        {mode === "choice" ? (
          <>
            <button
              type="button"
              className={`${styles.arenaHalf} ${styles.arenaHalfLeft}`}
              aria-label="Respond left"
              onPointerDown={(e) => onHalfPointerDown(e, "left")}
            />
            <button
              type="button"
              className={`${styles.arenaHalf} ${styles.arenaHalfRight}`}
              aria-label="Respond right"
              onPointerDown={(e) => onHalfPointerDown(e, "right")}
            />
            <span className={`${styles.halfLabel} ${styles.halfLabelLeft}`}>Left</span>
            <span className={`${styles.halfLabel} ${styles.halfLabelRight}`}>Right</span>
          </>
        ) : null}
        {showFixation ? <span className={styles.fixation}>+</span> : null}
        {showStimulus && mode === "simple" ? (
          <div className={styles.stimulusWrap}>
            <div className={styles.circle} />
          </div>
        ) : null}
        {showStimulus && mode === "choice" && choiceDir ? (
          <div className={styles.stimulusWrap}>
            <span className={styles.arrow} aria-hidden>
              {choiceDir === "left" ? "←" : "→"}
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
