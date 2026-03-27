import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/Button/Button";
import type { NBackResult } from "@/types/metrics";
import { zScore } from "@/features/cognitive-tests/testUtils";
import styles from "./NBackTest.module.css";

export type NBackResultPayload = Omit<NBackResult, "durationMs" | "interrupted">;

interface NBackTestProps {
  paused: boolean;
  onComplete: (payload: NBackResultPayload) => void;
}

type UiPhase = "instructions" | "running" | "results";

type TrialPhase = "stimulus" | "fixation";

const STIMULUS_MS = 500;
const FIXATION_MS = 2000;
const SCORABLE_TRIALS = 20;
const TARGET_COUNT = 6;

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

function pickTargetIndices(targetCount: number, len: number): Set<number> {
  for (let attempt = 0; attempt < 10000; attempt++) {
    const set = new Set<number>();
    while (set.size < targetCount) {
      set.add(Math.floor(Math.random() * len));
    }
    const sorted = [...set].sort((a, b) => a - b);
    let ok = true;
    for (let i = 0; i < sorted.length - 1; i++) {
      if (sorted[i + 1]! - sorted[i]! === 1) {
        ok = false;
        break;
      }
    }
    if (ok) {
      return set;
    }
  }
  throw new Error("pickTargetIndices: could not sample non-adjacent targets");
}

function pickLetter(forbidden: ReadonlySet<string>): string | null {
  const candidates = LETTERS.filter((letter) => !forbidden.has(letter));
  if (candidates.length === 0) {
    return null;
  }
  return candidates[Math.floor(Math.random() * candidates.length)]!;
}

function buildSequence(n: number): { letters: string[]; isTarget: boolean[] } {
  const buffer = n;
  const total = buffer + SCORABLE_TRIALS;
  const targetRel = pickTargetIndices(TARGET_COUNT, SCORABLE_TRIALS);
  const letters: string[] = [];
  const isTarget: boolean[] = [];

  for (let i = 0; i < total; i++) {
    const rel = i - buffer;
    const trialIsTarget = rel >= 0 && targetRel.has(rel);
    isTarget.push(trialIsTarget);

    if (trialIsTarget) {
      letters.push(letters[i - n]!);
      continue;
    }

    const forbidden = new Set<string>();
    if (i >= n) {
      forbidden.add(letters[i - n]!);
    }
    if (n > 1 && i - (n - 1) >= 0) {
      forbidden.add(letters[i - (n - 1)]!);
    }
    if (i - (n + 1) >= 0) {
      forbidden.add(letters[i - (n + 1)]!);
    }
    const chosen = pickLetter(forbidden);
    if (chosen === null) {
      throw new Error("pickLetter exhausted alphabet");
    }
    letters.push(chosen);
  }

  return { letters, isTarget };
}

function tryBuildSequence(n: number): { letters: string[]; isTarget: boolean[] } | null {
  for (let attempt = 0; attempt < 200; attempt++) {
    try {
      return buildSequence(n);
    } catch {
      // pickTargetIndices or pickLetter edge case — retry
    }
  }
  return null;
}

function computeDPrime(hits: number, misses: number, falseAlarms: number, correctRejections: number): number {
  const nSignal = hits + misses;
  const nNoise = falseAlarms + correctRejections;
  const pHit = (hits + 0.5) / (nSignal + 1);
  const pFa = (falseAlarms + 0.5) / (nNoise + 1);
  return zScore(pHit) - zScore(pFa);
}

function mean(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  return values.reduce((acc, v) => acc + v, 0) / values.length;
}

export function NBackTest({ paused, onComplete }: NBackTestProps) {
  const [uiPhase, setUiPhase] = useState<UiPhase>("instructions");
  const [nLevel, setNLevel] = useState(2);
  const [letters, setLetters] = useState<string[]>([]);
  const [trialIndex, setTrialIndex] = useState(0);
  const [trialPhase, setTrialPhase] = useState<TrialPhase>("stimulus");
  const [payload, setPayload] = useState<NBackResultPayload | null>(null);

  const pausedRef = useRef(paused);
  const trialIndexRef = useRef(0);
  const trialPhaseRef = useRef<TrialPhase>("stimulus");
  const lettersRef = useRef<string[]>([]);
  const isTargetRef = useRef<boolean[]>([]);
  const nLevelRef = useRef(nLevel);
  const onsetRef = useRef<number | null>(null);
  const respondedRef = useRef(false);
  const hitRtMsRef = useRef<number[]>([]);
  const hitsRef = useRef(0);
  const missesRef = useRef(0);
  const falseAlarmsRef = useRef(0);
  const correctRejectionsRef = useRef(0);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    trialIndexRef.current = trialIndex;
  }, [trialIndex]);

  useEffect(() => {
    trialPhaseRef.current = trialPhase;
  }, [trialPhase]);

  useEffect(() => {
    nLevelRef.current = nLevel;
  }, [nLevel]);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const finishedRef = useRef(false);

  const totalTrialCount = useMemo(() => {
    if (letters.length > 0) {
      return letters.length;
    }
    return nLevel + SCORABLE_TRIALS;
  }, [letters.length, nLevel]);

  const recordScorableOutcome = useCallback((absoluteIndex: number) => {
    const level = nLevelRef.current;
    if (absoluteIndex < level) {
      return;
    }
    const target = isTargetRef.current[absoluteIndex];
    const responded = respondedRef.current;
    if (target) {
      if (responded) {
        hitsRef.current += 1;
      } else {
        missesRef.current += 1;
      }
      return;
    }
    if (responded) {
      falseAlarmsRef.current += 1;
    } else {
      correctRejectionsRef.current += 1;
    }
  }, []);

  const goToResults = useCallback(() => {
    if (finishedRef.current) {
      return;
    }
    finishedRef.current = true;
    clearTimer();
    const hits = hitsRef.current;
    const misses = missesRef.current;
    const falseAlarms = falseAlarmsRef.current;
    const correctRejections = correctRejectionsRef.current;
    const hitRts = hitRtMsRef.current;
    const level = nLevelRef.current;
    const seqLen = lettersRef.current.length;

    const accuracy =
      SCORABLE_TRIALS > 0 ? (hits + correctRejections) / SCORABLE_TRIALS : 0;
    const dPrime = computeDPrime(hits, misses, falseAlarms, correctRejections);

    setPayload({
      testType: "n_back",
      nLevel: level,
      dPrime,
      accuracy,
      hits,
      misses,
      falseAlarms,
      correctRejections,
      meanHitRtMs: mean(hitRts),
      trialCount: SCORABLE_TRIALS,
      sequenceLength: seqLen,
    });
    setUiPhase("results");
  }, [clearTimer]);

  useEffect(() => {
    return () => {
      clearTimer();
    };
  }, [clearTimer]);

  useLayoutEffect(() => {
    if (uiPhase !== "running" || trialPhase !== "stimulus") {
      onsetRef.current = null;
      return undefined;
    }
    const id = window.requestAnimationFrame((ts) => {
      onsetRef.current = ts;
    });
    return () => {
      window.cancelAnimationFrame(id);
    };
  }, [uiPhase, trialPhase, trialIndex]);

  useEffect(() => {
    if (uiPhase !== "running" || trialPhase !== "stimulus") {
      return undefined;
    }
    respondedRef.current = false;
    return undefined;
  }, [uiPhase, trialPhase, trialIndex]);

  useEffect(() => {
    if (uiPhase !== "running") {
      return undefined;
    }

    const total = lettersRef.current.length;
    if (total === 0) {
      return undefined;
    }

    if (trialPhase === "stimulus") {
      clearTimer();
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        if (trialPhaseRef.current !== "stimulus" || trialIndexRef.current !== trialIndex) {
          return;
        }
        recordScorableOutcome(trialIndexRef.current);
        setTrialPhase("fixation");
      }, STIMULUS_MS);
      return () => {
        clearTimer();
      };
    }

    if (trialPhase === "fixation") {
      clearTimer();
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        if (trialPhaseRef.current !== "fixation" || trialIndexRef.current !== trialIndex) {
          return;
        }
        const ti = trialIndexRef.current;
        if (ti >= total - 1) {
          goToResults();
          return;
        }
        trialIndexRef.current = ti + 1;
        setTrialIndex(ti + 1);
        setTrialPhase("stimulus");
      }, FIXATION_MS);
      return () => {
        clearTimer();
      };
    }

    return undefined;
  }, [clearTimer, goToResults, recordScorableOutcome, trialIndex, trialPhase, uiPhase]);

  const registerMatch = useCallback(
    (timeStamp: number) => {
      if (pausedRef.current || uiPhase !== "running" || trialPhaseRef.current !== "stimulus") {
        return;
      }
      if (respondedRef.current) {
        return;
      }
      const onset = onsetRef.current;
      if (onset === null) {
        return;
      }
      respondedRef.current = true;
      const rt = timeStamp - onset;
      const absoluteIndex = trialIndexRef.current;
      const target = isTargetRef.current[absoluteIndex];
      if (target && absoluteIndex >= nLevelRef.current) {
        hitRtMsRef.current.push(rt);
      }
    },
    [uiPhase],
  );

  useEffect(() => {
    if (uiPhase !== "running") {
      return undefined;
    }

    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.repeat) {
        return;
      }
      if (ev.key !== " " && ev.key !== "Spacebar") {
        return;
      }
      ev.preventDefault();
      registerMatch(ev.timeStamp);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [registerMatch, uiPhase]);

  const onMatchPointerDown = (ev: React.PointerEvent<HTMLButtonElement>) => {
    ev.preventDefault();
    registerMatch(ev.nativeEvent.timeStamp);
  };

  const startBlock = () => {
    const built = tryBuildSequence(nLevel);
    if (!built) {
      return;
    }
    clearTimer();
    finishedRef.current = false;
    lettersRef.current = built.letters;
    isTargetRef.current = built.isTarget;
    setLetters(built.letters);
    hitsRef.current = 0;
    missesRef.current = 0;
    falseAlarmsRef.current = 0;
    correctRejectionsRef.current = 0;
    hitRtMsRef.current = [];
    trialIndexRef.current = 0;
    setTrialIndex(0);
    setTrialPhase("stimulus");
    setPayload(null);
    setUiPhase("running");
  };

  const finishAndSave = () => {
    if (payload) {
      onComplete(payload);
    }
  };

  if (uiPhase === "instructions") {
    return (
      <div className={styles.root}>
        <div className={styles.instructions}>
          <p className={styles.instructionsLead}>
            A new letter appears every few seconds. Press MATCH only when the current letter is the same as the one
            from <strong>N</strong> steps ago (N-back). The first {nLevel} letters are practice buffer trials and are
            not scored.
          </p>
          <div className={styles.modeRow} role="group" aria-label="N-back level">
            {([1, 2, 3] as const).map((level) => (
              <button
                key={level}
                type="button"
                className={`${styles.modeButton} ${nLevel === level ? styles.modeButtonActive : ""}`}
                onClick={() => setNLevel(level)}
              >
                {level}-back
              </button>
            ))}
          </div>
          <h4 className={styles.examplesTitle}>Worked examples (2-back)</h4>
          <ol className={styles.examplesList}>
            <li>
              Letters: <span className={styles.exampleLetters}>H → F → H</span>. The third H matches the letter two
              steps back — press MATCH.
            </li>
            <li>
              Letters: <span className={styles.exampleLetters}>P → Q → R</span>. The third letter R does not match P
              (two back) — do not press.
            </li>
            <li>
              Letters: <span className={styles.exampleLetters}>M → K → M</span>. The third M matches M from two steps
              back — press MATCH.
            </li>
          </ol>
          <p className={styles.instructionsLead}>
            Each letter shows for {STIMULUS_MS / 1000} s, then a cross appears for {FIXATION_MS / 1000} s. There is no
            feedback until the end. Use the button or Spacebar.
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
              <span className={styles.statLabel}>d-prime (log-linear)</span>
              <span className={styles.statValue}>{payload.dPrime.toFixed(2)}</span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statLabel}>Accuracy</span>
              <span className={styles.statValue}>{(payload.accuracy * 100).toFixed(1)}%</span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statLabel}>Mean hit RT</span>
              <span className={styles.statValue}>{payload.meanHitRtMs.toFixed(1)} ms</span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statLabel}>Hits</span>
              <span className={styles.statValue}>{String(payload.hits)}</span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statLabel}>Misses</span>
              <span className={styles.statValue}>{String(payload.misses)}</span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statLabel}>False alarms</span>
              <span className={styles.statValue}>{String(payload.falseAlarms)}</span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statLabel}>Correct rejections</span>
              <span className={styles.statValue}>{String(payload.correctRejections)}</span>
            </div>
          </div>
          <div className={styles.actions}>
            <Button onClick={finishAndSave}>Save and finish</Button>
          </div>
        </div>
      </div>
    );
  }

  const currentLetter = letters[trialIndex];
  const progressRatio =
    totalTrialCount > 0 ? Math.min(1, (trialIndex + (trialPhase === "fixation" ? 1 : 0)) / totalTrialCount) : 0;
  const showLetter = trialPhase === "stimulus" && currentLetter !== undefined;

  return (
    <div className={styles.root}>
      {paused ? (
        <div className={styles.pausedBanner} role="status">
          Paused — tab not visible. Timers may be affected; results stay flagged if you hid the tab.
        </div>
      ) : null}
      <div className={styles.progressWrap}>
        <p className={styles.progressLabel}>
          Trial {Math.min(trialIndex + 1, totalTrialCount)} / {totalTrialCount}
        </p>
        <div className={styles.progressTrack} aria-hidden>
          <div className={styles.progressFill} style={{ width: `${progressRatio * 100}%` }} />
        </div>
      </div>
      <div className={styles.arena}>
        {showLetter ? (
          <span className={styles.stimulus} aria-live="polite">
            {currentLetter}
          </span>
        ) : (
          <span className={styles.fixation} aria-hidden>
            +
          </span>
        )}
        <button
          type="button"
          className={styles.matchButton}
          onPointerDown={onMatchPointerDown}
          disabled={paused}
        >
          MATCH
        </button>
      </div>
    </div>
  );
}
