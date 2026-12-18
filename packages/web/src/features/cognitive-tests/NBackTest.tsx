import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button, SegmentedControl, Stat, StatGrid } from "@/components/ui";
import type { NBackResult } from "@/types/metrics";
import { zScore } from "./testUtils";
import { CountdownOverlay } from "./CountdownOverlay";
import styles from "./NBackTest.module.css";

export type NBackResultPayload = Omit<
  NBackResult,
  "durationMs" | "interrupted" | "platform" | "minutesSinceDose"
>;

interface NBackTestProps {
  paused: boolean;
  /** Reports when the participant is mid-test, so the runner can lock navigation. */
  onActiveChange?: (active: boolean) => void;
  onComplete: (payload: NBackResultPayload) => void;
}

type UiPhase = "setup" | "countdown" | "running" | "results";
type TrialPhase = "stimulus" | "blank";

const STIMULUS_MS = 500;
const BLANK_MS = 2000;

/**
 * Enough scorable trials for d′ to mean something.
 *
 * d′ is a ratio of hit rate to false-alarm rate, and with only a handful of
 * targets a single missed match swings it wildly. Sixty trials with a third of
 * them targets keeps the measurement error well below the size of change worth
 * noticing.
 */
const SCORABLE_TRIALS = 60;
const TARGET_COUNT = 20;

const LETTERS = "BCDFGHJKLMNPQRSTVWXZ".split("");

const LEVEL_OPTIONS = [
  { value: "1", label: "1-back" },
  { value: "2", label: "2-back" },
  { value: "3", label: "3-back" },
];

export function NBackTest({ paused, onActiveChange, onComplete }: NBackTestProps) {
  const [uiPhase, setUiPhase] = useState<UiPhase>("setup");

  const isActive = uiPhase === "countdown" || uiPhase === "running";
  useEffect(() => {
    onActiveChange?.(isActive);
  }, [isActive, onActiveChange]);
  const [nLevel, setNLevel] = useState(2);
  const [letters, setLetters] = useState<string[]>([]);
  const [trialIndex, setTrialIndex] = useState(0);
  const [trialPhase, setTrialPhase] = useState<TrialPhase>("stimulus");
  const [responded, setResponded] = useState(false);
  const [payload, setPayload] = useState<NBackResultPayload | null>(null);

  const pausedRef = useRef(paused);
  const lettersRef = useRef<string[]>([]);
  const isTargetRef = useRef<boolean[]>([]);
  const trialIndexRef = useRef(0);
  const trialPhaseRef = useRef<TrialPhase>("stimulus");
  const nLevelRef = useRef(nLevel);
  const onsetRef = useRef<number | null>(null);
  const respondedRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const finishedRef = useRef(false);
  const tally = useRef(emptyTally());

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    nLevelRef.current = nLevel;
  }, [nLevel]);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearTimer(), [clearTimer]);

  /** Scores the trial that is ending. Buffer trials have no correct answer. */
  const scoreTrial = useCallback((index: number) => {
    if (index < nLevelRef.current) {
      return;
    }

    const isTarget = isTargetRef.current[index] === true;
    const didRespond = respondedRef.current;

    if (isTarget) {
      if (didRespond) {
        tally.current.hits += 1;
      } else {
        tally.current.misses += 1;
      }
      return;
    }

    if (didRespond) {
      tally.current.falseAlarms += 1;
    } else {
      tally.current.correctRejections += 1;
    }
  }, []);

  const finish = useCallback(() => {
    if (finishedRef.current) {
      return;
    }
    finishedRef.current = true;
    clearTimer();

    const { hits, misses, falseAlarms, correctRejections, hitRts } = tally.current;
    const scored = hits + misses + falseAlarms + correctRejections;

    setPayload({
      testType: "n_back",
      nLevel: nLevelRef.current,
      dPrime: computeDPrime(hits, misses, falseAlarms, correctRejections),
      accuracy: scored > 0 ? (hits + correctRejections) / scored : 0,
      hits,
      misses,
      falseAlarms,
      correctRejections,
      meanHitRtMs:
        hitRts.length > 0
          ? hitRts.reduce((sum, value) => sum + value, 0) / hitRts.length
          : 0,
      trialCount: scored,
      sequenceLength: lettersRef.current.length,
    });
    setUiPhase("results");
  }, [clearTimer]);

  /**
   * Drives the trial clock.
   *
   * A response counts for the whole trial — the letter plus the blank that
   * follows it — because a match in a 2-back takes most people well over half
   * a second to recognise. Accepting responses only while the letter is on
   * screen would score almost every genuine match as a miss.
   */
  useEffect(() => {
    if (uiPhase !== "running" || paused) {
      return undefined;
    }

    const total = lettersRef.current.length;
    if (total === 0) {
      return undefined;
    }

    clearTimer();

    if (trialPhase === "stimulus") {
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        trialPhaseRef.current = "blank";
        setTrialPhase("blank");
      }, STIMULUS_MS);
    } else {
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        const index = trialIndexRef.current;
        scoreTrial(index);

        if (index >= total - 1) {
          finish();
          return;
        }

        trialIndexRef.current = index + 1;
        respondedRef.current = false;
        setResponded(false);
        setTrialIndex(index + 1);
        trialPhaseRef.current = "stimulus";
        setTrialPhase("stimulus");
      }, BLANK_MS);
    }

    return () => clearTimer();
  }, [clearTimer, finish, paused, scoreTrial, trialIndex, trialPhase, uiPhase]);

  useLayoutEffect(() => {
    if (uiPhase !== "running" || trialPhase !== "stimulus") {
      return undefined;
    }
    const frame = window.requestAnimationFrame((timestamp) => {
      onsetRef.current = timestamp;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [trialIndex, trialPhase, uiPhase]);

  const registerMatch = useCallback(
    (timeStamp: number) => {
      if (pausedRef.current || uiPhase !== "running" || respondedRef.current) {
        return;
      }

      respondedRef.current = true;
      setResponded(true);

      const index = trialIndexRef.current;
      const onset = onsetRef.current;
      if (
        onset !== null &&
        index >= nLevelRef.current &&
        isTargetRef.current[index] === true
      ) {
        tally.current.hitRts.push(timeStamp - onset);
      }
    },
    [uiPhase],
  );

  useEffect(() => {
    if (uiPhase !== "running") {
      return undefined;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || (event.key !== " " && event.key !== "Spacebar")) {
        return;
      }
      event.preventDefault();
      registerMatch(event.timeStamp);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [registerMatch, uiPhase]);

  const beginBlock = () => {
    const sequence = buildSequence(nLevel);
    if (!sequence) {
      return;
    }

    clearTimer();
    finishedRef.current = false;
    tally.current = emptyTally();
    lettersRef.current = sequence.letters;
    isTargetRef.current = sequence.isTarget;
    trialIndexRef.current = 0;
    respondedRef.current = false;
    trialPhaseRef.current = "stimulus";

    setLetters(sequence.letters);
    setTrialIndex(0);
    setResponded(false);
    setTrialPhase("stimulus");
    setPayload(null);
    setUiPhase("running");
  };

  if (uiPhase === "setup") {
    return (
      <div className={styles.root}>
        <div className={styles.setup}>
          <SegmentedControl
            label="Level"
            value={String(nLevel)}
            options={LEVEL_OPTIONS}
            onChange={(value) => setNLevel(Number.parseInt(value, 10))}
            fullWidth
          />

          <ol className={styles.rules}>
            <li>
              Letters appear one at a time. Press MATCH when the letter is the
              same as the one <strong>{nLevel}</strong> back.
            </li>
            <li>You have until the next letter appears to respond.</li>
            <li>
              The first {nLevel} {nLevel === 1 ? "letter is" : "letters are"} not
              scored — there is nothing to compare yet.
            </li>
          </ol>

          <div className={styles.example} aria-label={`${nLevel}-back example`}>
            {buildExample(nLevel).map((item, index) => (
              <span
                key={index}
                className={`${styles.exampleLetter} ${
                  item.isMatch ? styles.exampleMatch : ""
                }`}
              >
                {item.letter}
              </span>
            ))}
          </div>
          <p className={styles.exampleCaption}>
            Highlighted letters are matches.
          </p>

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
        label={`Press MATCH on a repeat from ${nLevel} back`}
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
              label="d′"
              value={payload.dPrime.toFixed(2)}
              meta="signal vs noise"
              tone="accent"
            />
            <Stat
              label="Accuracy"
              value={Math.round(payload.accuracy * 100)}
              unit="%"
            />
            <Stat
              label="Hits"
              value={`${payload.hits}/${payload.hits + payload.misses}`}
            />
            <Stat label="False alarms" value={String(payload.falseAlarms)} />
            <Stat
              label="Hit speed"
              value={Math.round(payload.meanHitRtMs)}
              unit="ms"
            />
          </StatGrid>
          <Button size="lg" fullWidth onClick={() => onComplete(payload)}>
            Save result
          </Button>
        </div>
      </div>
    );
  }

  const total = letters.length;
  const currentLetter = letters[trialIndex];
  const isBuffer = trialIndex < nLevel;

  return (
    <div className={styles.root}>
      <div className={styles.statusBar}>
        <span>
          {isBuffer
            ? "Warm-up"
            : `${Math.max(0, trialIndex - nLevel + 1)} / ${SCORABLE_TRIALS}`}
        </span>
        <span>{nLevel}-back</span>
      </div>
      <div className={styles.progressTrack} aria-hidden="true">
        <div
          className={styles.progressFill}
          style={{ width: `${total > 0 ? ((trialIndex + 1) / total) * 100 : 0}%` }}
        />
      </div>

      {paused ? (
        <p className={styles.paused} role="status">
          Paused while the tab is hidden
        </p>
      ) : null}

      <div className={styles.arena}>
        {trialPhase === "stimulus" && currentLetter ? (
          <span className={styles.stimulus}>{currentLetter}</span>
        ) : (
          <span className={styles.fixation} aria-hidden="true">
            +
          </span>
        )}
      </div>

      <button
        type="button"
        className={`${styles.matchButton} ${responded ? styles.matchButtonPressed : ""}`}
        onPointerDown={(event) => {
          event.preventDefault();
          registerMatch(event.nativeEvent.timeStamp);
        }}
        disabled={paused}
      >
        {responded ? "Match noted" : "Match"}
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */

interface Tally {
  hits: number;
  misses: number;
  falseAlarms: number;
  correctRejections: number;
  hitRts: number[];
}

function emptyTally(): Tally {
  return { hits: 0, misses: 0, falseAlarms: 0, correctRejections: 0, hitRts: [] };
}

/**
 * d′ with the log-linear correction.
 *
 * Adding half a trial to each count keeps the score finite when every target is
 * hit or none is, which otherwise produces an infinite d′.
 */
function computeDPrime(
  hits: number,
  misses: number,
  falseAlarms: number,
  correctRejections: number,
): number {
  const signals = hits + misses;
  const noise = falseAlarms + correctRejections;
  if (signals === 0 || noise === 0) {
    return 0;
  }

  const hitRate = (hits + 0.5) / (signals + 1);
  const falseAlarmRate = (falseAlarms + 0.5) / (noise + 1);
  return zScore(hitRate) - zScore(falseAlarmRate);
}

interface Sequence {
  letters: string[];
  isTarget: boolean[];
}

/**
 * Builds a letter sequence with a fixed number of matches.
 *
 * Non-target letters avoid repeating anything at n-1, n or n+1 positions back,
 * so a near-miss cannot be mistaken for a match and the target count is exact.
 */
function buildSequence(n: number): Sequence | null {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const sequence = tryBuildSequence(n);
    if (sequence) {
      return sequence;
    }
  }
  return null;
}

function tryBuildSequence(n: number): Sequence | null {
  const targetPositions = pickTargetPositions(TARGET_COUNT, SCORABLE_TRIALS);
  if (!targetPositions) {
    return null;
  }

  const total = n + SCORABLE_TRIALS;
  const letters: string[] = [];
  const isTarget: boolean[] = [];

  for (let index = 0; index < total; index += 1) {
    const scorableIndex = index - n;
    const shouldBeTarget =
      scorableIndex >= 0 && targetPositions.has(scorableIndex);
    isTarget.push(shouldBeTarget);

    if (shouldBeTarget) {
      letters.push(letters[index - n]!);
      continue;
    }

    const forbidden = new Set<string>();
    for (const offset of [n - 1, n, n + 1]) {
      if (offset > 0 && index - offset >= 0) {
        forbidden.add(letters[index - offset]!);
      }
    }

    const candidates = LETTERS.filter((letter) => !forbidden.has(letter));
    if (candidates.length === 0) {
      return null;
    }
    letters.push(candidates[Math.floor(Math.random() * candidates.length)]!);
  }

  return { letters, isTarget };
}

/** Target positions, never two in a row, so matches stay distinguishable. */
function pickTargetPositions(count: number, length: number): Set<number> | null {
  for (let attempt = 0; attempt < 2000; attempt += 1) {
    const positions = new Set<number>();
    while (positions.size < count) {
      positions.add(Math.floor(Math.random() * length));
    }

    const sorted = [...positions].sort((left, right) => left - right);
    const hasAdjacent = sorted.some(
      (value, index) => index > 0 && value - sorted[index - 1]! === 1,
    );
    if (!hasAdjacent) {
      return positions;
    }
  }
  return null;
}

/** A short worked example for the instructions. */
function buildExample(n: number): Array<{ letter: string; isMatch: boolean }> {
  const letters = ["H", "K", "H", "R", "K", "R"];
  return letters.map((letter, index) => ({
    letter,
    isMatch: index >= n && letters[index - n] === letter,
  }));
}
