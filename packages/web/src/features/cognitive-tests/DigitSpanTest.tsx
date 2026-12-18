import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, SegmentedControl } from "@/components/ui";
import type { DigitSpanMode, DigitSpanResult } from "@/types/metrics";
import styles from "./DigitSpanTest.module.css";

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
const READY_MS = 1000;
const DIGIT_VISIBLE_MS = 800;
const DIGIT_BLANK_MS = 200;

const MODE_CONFIG: Record<
  DigitSpanMode,
  { startingSpan: number; maxSpan: number; label: string }
> = {
  forward: {
    startingSpan: 3,
    maxSpan: 9,
    label: "Forward",
  },
  backward: {
    startingSpan: 2,
    maxSpan: 8,
    label: "Backward",
  },
};

type ModeSelection = DigitSpanMode | "both";
type UiPhase =
  | "setup"
  | "ready"
  | "presenting"
  | "recall"
  | "feedback"
  | "modeComplete"
  | "results";
type AdvanceAction = "nextTrial" | "nextSpan" | "completeMode";

interface DigitSpanTestProps {
  paused: boolean;
  /** Reports when the participant is mid-test, so the runner can lock navigation. */
  onActiveChange?: (active: boolean) => void;
  onComplete: (payload: DigitSpanResultPayload) => void;
}

type DigitSpanResultPayloadItem = Omit<DigitSpanResult, "durationMs" | "interrupted" | "platform" | "minutesSinceDose">;

export interface DigitSpanResultPayload {
  results: DigitSpanResultPayloadItem[];
}

interface ModeRuntimeState {
  mode: DigitSpanMode;
  startingSpan: number;
  maxSpanLimit: number;
  currentSpan: number;
  trialIndex: 0 | 1;
  spanSequences: [number[], number[]];
  spanCorrectCount: number;
  totalCorrectTrials: number;
  totalTrials: number;
  maxSpan: number;
}

interface TrialFeedback {
  isCorrect: boolean;
  expected: number[];
  confusionForwardEntry: boolean;
}

interface PendingAdvance {
  action: AdvanceAction;
  nextModeState?: ModeRuntimeState;
  completedModeResult?: DigitSpanResultPayloadItem;
}

export function DigitSpanTest({ paused, onActiveChange, onComplete }: DigitSpanTestProps) {
  const [selection, setSelection] = useState<ModeSelection>("both");
  const [uiPhase, setUiPhase] = useState<UiPhase>("setup");

  const isActive = uiPhase !== "setup" && uiPhase !== "results";
  useEffect(() => {
    onActiveChange?.(isActive);
  }, [isActive, onActiveChange]);
  const [modeQueue, setModeQueue] = useState<DigitSpanMode[]>([]);
  const [activeModeIndex, setActiveModeIndex] = useState(0);
  const [modeState, setModeState] = useState<ModeRuntimeState | null>(null);
  const [presentationStep, setPresentationStep] = useState(0);
  const [displayDigit, setDisplayDigit] = useState<number | null>(null);
  const [enteredDigits, setEnteredDigits] = useState<number[]>([]);
  const [trialFeedback, setTrialFeedback] = useState<TrialFeedback | null>(null);
  const [pendingAdvance, setPendingAdvance] = useState<PendingAdvance | null>(null);
  const [completedModeResults, setCompletedModeResults] = useState<
    DigitSpanResultPayloadItem[]
  >([]);

  const currentSequence = useMemo(() => {
    if (!modeState) {
      return null;
    }
    const sequence = modeState.spanSequences[modeState.trialIndex];
    return sequence ?? null;
  }, [modeState]);

  const activeModeLabel = modeState ? MODE_CONFIG[modeState.mode].label : null;
  const completedCurrentModeLabel = completedModeResults.length
    ? MODE_CONFIG[completedModeResults[completedModeResults.length - 1]!.mode].label
    : null;
  const hasNextMode = activeModeIndex < modeQueue.length - 1;
  const nextModeLabel = hasNextMode
    ? MODE_CONFIG[modeQueue[activeModeIndex + 1]!].label
    : null;

  useEffect(() => {
    if (uiPhase !== "ready" || paused || !modeState) {
      return undefined;
    }
    const timerId = window.setTimeout(() => {
      setPresentationStep(0);
      setDisplayDigit(null);
      setUiPhase("presenting");
    }, READY_MS);
    return () => {
      window.clearTimeout(timerId);
    };
  }, [modeState, paused, uiPhase]);

  useEffect(() => {
    if (uiPhase !== "presenting" || paused || !currentSequence) {
      return undefined;
    }

    const totalSteps = currentSequence.length * 2;
    if (presentationStep >= totalSteps) {
      setDisplayDigit(null);
      setUiPhase("recall");
      return undefined;
    }

    const isDigitStep = presentationStep % 2 === 0;
    const digitIndex = Math.floor(presentationStep / 2);
    setDisplayDigit(isDigitStep ? currentSequence[digitIndex] ?? null : null);

    const timerId = window.setTimeout(
      () => setPresentationStep((step) => step + 1),
      isDigitStep ? DIGIT_VISIBLE_MS : DIGIT_BLANK_MS,
    );

    return () => {
      window.clearTimeout(timerId);
    };
  }, [currentSequence, paused, presentationStep, uiPhase]);

  const startSession = () => {
    const queue: DigitSpanMode[] =
      selection === "both" ? ["forward", "backward"] : [selection];
    const firstMode = queue[0];
    if (!firstMode) {
      return;
    }

    setModeQueue(queue);
    setActiveModeIndex(0);
    setCompletedModeResults([]);
    setEnteredDigits([]);
    setTrialFeedback(null);
    setPendingAdvance(null);
    setDisplayDigit(null);
    setPresentationStep(0);
    setModeState(buildModeRuntimeState(firstMode));
    setUiPhase("ready");
  };

  const appendDigit = useCallback(
    (digit: number) => {
      if (uiPhase !== "recall" || paused || !currentSequence) {
        return;
      }
      setEnteredDigits((digits) =>
        digits.length >= currentSequence.length ? digits : [...digits, digit],
      );
    },
    [currentSequence, paused, uiPhase],
  );

  const removeLastDigit = useCallback(() => {
    if (uiPhase !== "recall" || paused) {
      return;
    }
    setEnteredDigits((digits) => digits.slice(0, Math.max(0, digits.length - 1)));
  }, [paused, uiPhase]);

  const submitDigits = useCallback(() => {
    if (uiPhase !== "recall" || !modeState || !currentSequence) {
      return;
    }

    const expected =
      modeState.mode === "forward" ? currentSequence : [...currentSequence].reverse();
    const isCorrect = arraysMatch(enteredDigits, expected);
    const confusionForwardEntry =
      modeState.mode === "backward" &&
      !isCorrect &&
      arraysMatch(enteredDigits, currentSequence);

    const updatedState: ModeRuntimeState = {
      ...modeState,
      totalTrials: modeState.totalTrials + 1,
      totalCorrectTrials: modeState.totalCorrectTrials + (isCorrect ? 1 : 0),
      maxSpan: isCorrect ? Math.max(modeState.maxSpan, modeState.currentSpan) : modeState.maxSpan,
      spanCorrectCount: modeState.spanCorrectCount + (isCorrect ? 1 : 0),
    };

    const pending = buildPendingAdvance(updatedState);
    setModeState(updatedState);
    setTrialFeedback({
      isCorrect,
      expected,
      confusionForwardEntry,
    });
    setPendingAdvance(pending);
    setUiPhase("feedback");
  }, [currentSequence, enteredDigits, modeState, uiPhase]);

  // Typing is far faster than tapping a keypad, and the recall phase is
  // untimed, so the input method does not affect the score.
  useEffect(() => {
    if (uiPhase !== "recall" || paused) {
      return undefined;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      if (event.key === "Backspace") {
        event.preventDefault();
        removeLastDigit();
        return;
      }

      if (event.key === "Enter") {
        event.preventDefault();
        submitDigits();
        return;
      }

      if (/^[1-9]$/.test(event.key)) {
        event.preventDefault();
        appendDigit(Number.parseInt(event.key, 10));
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [appendDigit, paused, removeLastDigit, submitDigits, uiPhase]);

  const continueAfterFeedback = () => {
    if (!pendingAdvance) {
      return;
    }

    if (pendingAdvance.action === "nextTrial" || pendingAdvance.action === "nextSpan") {
      if (!pendingAdvance.nextModeState) {
        return;
      }
      setModeState(pendingAdvance.nextModeState);
      setEnteredDigits([]);
      setTrialFeedback(null);
      setPendingAdvance(null);
      setDisplayDigit(null);
      setPresentationStep(0);
      setUiPhase("ready");
      return;
    }

    const modeResult = pendingAdvance.completedModeResult;
    if (!modeResult) {
      return;
    }

    setCompletedModeResults((previous) => [...previous, modeResult]);
    setModeState(null);
    setEnteredDigits([]);
    setTrialFeedback(null);
    setPendingAdvance(null);
    setDisplayDigit(null);
    setPresentationStep(0);
    setUiPhase(hasNextMode ? "modeComplete" : "results");
  };

  const startNextMode = () => {
    if (!hasNextMode) {
      setUiPhase("results");
      return;
    }
    const nextIndex = activeModeIndex + 1;
    const nextMode = modeQueue[nextIndex];
    if (!nextMode) {
      setUiPhase("results");
      return;
    }
    setActiveModeIndex(nextIndex);
    setModeState(buildModeRuntimeState(nextMode));
    setEnteredDigits([]);
    setTrialFeedback(null);
    setPendingAdvance(null);
    setDisplayDigit(null);
    setPresentationStep(0);
    setUiPhase("ready");
  };

  const saveAndFinish = () => {
    if (completedModeResults.length === 0) {
      return;
    }
    onComplete({ results: completedModeResults });
  };

  if (uiPhase === "setup") {
    return (
      <div className={styles.root}>
        <div className={styles.setup}>
          <p className={styles.hint}>
            Watch each sequence, then enter it back. Backward mode asks for it in
            reverse.
          </p>
          <SegmentedControl
            label="Mode"
            value={selection}
            options={[
              { value: "forward", label: "Forward" },
              { value: "backward", label: "Backward" },
              { value: "both", label: "Both" },
            ]}
            onChange={setSelection}
            fullWidth
          />
          <ul className={styles.rules}>
            <li>Two sequences at each length, getting longer as you succeed.</li>
            <li>Ends when both sequences at a length are wrong.</li>
            <li>Use the keypad or type the digits.</li>
          </ul>
          <Button size="lg" fullWidth onClick={startSession}>
            Start
          </Button>
        </div>
      </div>
    );
  }

  if (uiPhase === "modeComplete") {
    const latest = completedModeResults[completedModeResults.length - 1];
    return (
      <div className={styles.root}>
        <div className={styles.results}>
          <h3 className={styles.resultsTitle}>
            {completedCurrentModeLabel ? `${completedCurrentModeLabel} mode complete` : "Mode complete"}
          </h3>
          {latest ? <ModeResultCard result={latest} /> : null}
          <div className={styles.actions}>
            <Button onClick={startNextMode}>
              {nextModeLabel ? `Start ${nextModeLabel}` : "Continue"}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (uiPhase === "results") {
    return (
      <div className={styles.root}>
        <div className={styles.results}>
          <h3 className={styles.resultsTitle}>Results</h3>
          {completedModeResults.length > 0 ? (
            <div className={styles.modeResults}>
              {completedModeResults.map((result) => (
                <ModeResultCard key={result.mode} result={result} />
              ))}
            </div>
          ) : (
            <p className={styles.hint}>No completed mode to save.</p>
          )}
          <div className={styles.actions}>
            <Button onClick={saveAndFinish} disabled={completedModeResults.length === 0}>
              Save and finish
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const responseLength = currentSequence?.length ?? 0;
  const feedbackIsCorrect = trialFeedback?.isCorrect ?? false;
  const isBackwardMode = modeState?.mode === "backward";
  const continueButtonLabel = resolveContinueLabel(pendingAdvance);

  return (
    <div className={styles.root}>
      {paused ? (
        <div className={styles.pausedBanner} role="status">
          Paused — tab not visible. Resume to continue.
        </div>
      ) : null}

      {modeState ? (
        <div className={styles.statusRow}>
          <span>
            Mode: <strong>{activeModeLabel}</strong>
          </span>
          <span>
            Span {modeState.currentSpan} - Trial {modeState.trialIndex + 1}/2
          </span>
          <span>
            Correct {modeState.totalCorrectTrials}/{modeState.totalTrials}
          </span>
        </div>
      ) : null}

      {isBackwardMode ? (
        <p className={styles.backwardLabel}>Backward mode: enter digits in reverse order.</p>
      ) : null}

      <div className={styles.arena}>
        {uiPhase === "ready" ? <p className={styles.readyText}>Get ready...</p> : null}
        {uiPhase === "presenting" ? (
          <div className={styles.stimulus} aria-live="polite">
            {displayDigit ?? ""}
          </div>
        ) : null}
        {uiPhase === "recall" ? (
          <div className={styles.recall}>
            <p className={styles.recallPrompt}>
              {isBackwardMode ? "Enter sequence backward" : "Enter sequence forward"}
            </p>
            <div className={styles.dots} aria-label={`Entered ${enteredDigits.length} digits`}>
              {Array.from({ length: responseLength }, (_, index) => (
                <span
                  key={index}
                  className={`${styles.dot} ${index < enteredDigits.length ? styles.dotFilled : ""}`}
                  aria-hidden
                />
              ))}
            </div>
            <div className={styles.keypad} role="group" aria-label="Number pad">
              {DIGITS.map((digit) => (
                <button
                  key={digit}
                  type="button"
                  className={styles.keyButton}
                  onClick={() => appendDigit(digit)}
                  disabled={paused || enteredDigits.length >= responseLength}
                >
                  {digit}
                </button>
              ))}
            </div>
            <div className={styles.keypadActions}>
              <button
                type="button"
                className={styles.actionButton}
                onClick={removeLastDigit}
                disabled={paused || enteredDigits.length === 0}
              >
                Backspace
              </button>
              <button
                type="button"
                className={styles.actionButton}
                onClick={submitDigits}
                disabled={paused || enteredDigits.length !== responseLength}
              >
                Submit
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {uiPhase === "feedback" && trialFeedback ? (
        <div className={styles.feedback}>
          <p className={feedbackIsCorrect ? styles.feedbackGood : styles.feedbackBad}>
            {feedbackIsCorrect ? "Correct" : "Incorrect"}
          </p>
          {!feedbackIsCorrect ? (
            <p className={styles.feedbackExpected}>
              Expected: {trialFeedback.expected.join(" ")}
            </p>
          ) : null}
          {trialFeedback.confusionForwardEntry ? (
            <p className={styles.backwardReminder}>
              Backward reminder: you entered the forward order. Reverse the sequence before submitting.
            </p>
          ) : null}
          <div className={styles.actions}>
            <Button onClick={continueAfterFeedback}>{continueButtonLabel}</Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ModeResultCard({ result }: { result: DigitSpanResultPayloadItem }) {
  const modeLabel = MODE_CONFIG[result.mode].label;
  return (
    <section className={styles.modeCard}>
      <h4 className={styles.modeTitle}>{modeLabel}</h4>
      <div className={styles.modeStats}>
        <span>Max span: {result.maxSpan}</span>
        <span>
          Correct trials: {result.totalCorrectTrials}/{result.totalTrials}
        </span>
        <span>Start span: {result.startingSpan}</span>
      </div>
    </section>
  );
}

function buildModeRuntimeState(mode: DigitSpanMode): ModeRuntimeState {
  const config = MODE_CONFIG[mode];
  const spanSequences = generateTwoSpanSequences(config.startingSpan);
  return {
    mode,
    startingSpan: config.startingSpan,
    maxSpanLimit: config.maxSpan,
    currentSpan: config.startingSpan,
    trialIndex: 0,
    spanSequences,
    spanCorrectCount: 0,
    totalCorrectTrials: 0,
    totalTrials: 0,
    maxSpan: 0,
  };
}

function buildPendingAdvance(updatedState: ModeRuntimeState): PendingAdvance {
  if (updatedState.trialIndex === 0) {
    return {
      action: "nextTrial",
      nextModeState: {
        ...updatedState,
        trialIndex: 1,
      },
    };
  }

  const shouldEndMode =
    updatedState.spanCorrectCount === 0 || updatedState.currentSpan >= updatedState.maxSpanLimit;

  if (shouldEndMode) {
    return {
      action: "completeMode",
      completedModeResult: {
        testType: "digit_span",
        mode: updatedState.mode,
        maxSpan: updatedState.maxSpan,
        totalCorrectTrials: updatedState.totalCorrectTrials,
        totalTrials: updatedState.totalTrials,
        startingSpan: updatedState.startingSpan,
      },
    };
  }

  const nextSpan = updatedState.currentSpan + 1;
  return {
    action: "nextSpan",
    nextModeState: {
      ...updatedState,
      currentSpan: nextSpan,
      trialIndex: 0,
      spanCorrectCount: 0,
      spanSequences: generateTwoSpanSequences(nextSpan),
    },
  };
}

function resolveContinueLabel(pendingAdvance: PendingAdvance | null): string {
  if (!pendingAdvance) {
    return "Continue";
  }
  if (pendingAdvance.action === "nextTrial") {
    return "Next sequence";
  }
  if (pendingAdvance.action === "nextSpan") {
    const nextSpan = pendingAdvance.nextModeState?.currentSpan;
    return nextSpan ? `Continue to span ${nextSpan}` : "Continue";
  }
  return "Continue";
}

function generateTwoSpanSequences(spanLength: number): [number[], number[]] {
  const first = generateSpanSequence(spanLength);
  let second = generateSpanSequence(spanLength);
  let attempts = 0;
  while (arraysMatch(first, second) && attempts < 200) {
    second = generateSpanSequence(spanLength);
    attempts += 1;
  }
  if (arraysMatch(first, second)) {
    throw new Error("Failed to generate two distinct digit span sequences.");
  }
  return [first, second];
}

function generateSpanSequence(spanLength: number): number[] {
  if (spanLength > DIGITS.length) {
    throw new Error("Span length exceeds available unique digits.");
  }

  for (let attempt = 0; attempt < 600; attempt++) {
    const shuffled = shuffle([...DIGITS]);
    const candidate = shuffled.slice(0, spanLength);
    if (!hasAscendingDescendingRun(candidate)) {
      return candidate;
    }
  }

  throw new Error("Failed to generate a valid digit span sequence.");
}

function hasAscendingDescendingRun(sequence: number[]): boolean {
  if (sequence.length < 3) {
    return false;
  }
  for (let index = 2; index < sequence.length; index++) {
    const a = sequence[index - 2];
    const b = sequence[index - 1];
    const c = sequence[index];
    if (a === undefined || b === undefined || c === undefined) {
      continue;
    }
    if (b - a === 1 && c - b === 1) {
      return true;
    }
    if (b - a === -1 && c - b === -1) {
      return true;
    }
  }
  return false;
}

function arraysMatch(a: number[], b: number[]): boolean {
  if (a.length !== b.length) {
    return false;
  }
  return a.every((value, index) => value === b[index]);
}

function shuffle<T>(values: T[]): T[] {
  for (let index = values.length - 1; index > 0; index--) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    const temp = values[index];
    values[index] = values[randomIndex] as T;
    values[randomIndex] = temp as T;
  }
  return values;
}
