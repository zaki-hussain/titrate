import { useCallback, useLayoutEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Button } from "@/components/Button/Button";
import { Card } from "@/components/Card/Card";
import {
  CountdownOverlay,
  saveCognitiveTestResult,
  TestState,
  useHighResTimer,
  useTestStateMachine,
  useVisibilityGuard,
} from "@/features/cognitive-tests/testUtils";
import {
  NBackTest,
  type NBackResultPayload,
} from "@/features/cognitive-tests/NBackTest";
import {
  ReactionTimeTest,
  type ReactionTimeResultPayload,
} from "@/features/cognitive-tests/ReactionTimeTest";
import {
  TrailMakingTest,
  type TrailMakingResultPayload,
} from "@/features/cognitive-tests/TrailMakingTest";
import {
  DigitSpanTest,
  type DigitSpanResultPayload,
} from "@/features/cognitive-tests/DigitSpanTest";
import styles from "@/features/cognitive-tests/CognitiveTestRunnerPage.module.css";

const SUPPORTED_TEST_TYPES = [
  "reaction_time",
  "n_back",
  "trail_making",
  "digit_span",
] as const;

type SupportedTestType = (typeof SUPPORTED_TEST_TYPES)[number];

const TEST_TITLES: Record<SupportedTestType, string> = {
  reaction_time: "Reaction Time",
  n_back: "N-Back",
  trail_making: "Trail Making",
  digit_span: "Digit Span",
};

export function CognitiveTestRunnerPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { testType: rawTestType } = useParams();
  const testType = parseTestType(rawTestType);
  const stateMachine = useTestStateMachine(TestState.INSTRUCTIONS);
  const timer = useHighResTimer();
  const visibilityGuard = useVisibilityGuard({ invalidateAfterMs: 5000 });
  const [countdownToken, setCountdownToken] = useState(0);

  const queue = useMemo(
    () => parseQueue(searchParams.get("queue")),
    [searchParams],
  );
  const currentQueueIndex = queue.findIndex((item) => item === testType);
  const hasNextInQueue =
    currentQueueIndex >= 0 && currentQueueIndex < queue.length - 1;
  const nextInQueue = hasNextInQueue ? queue[currentQueueIndex + 1] : undefined;

  const { transitionToCompleted, transitionToInstructions } = stateMachine;
  const resetTimer = timer.reset;
  const clearVisibilityFlags = visibilityGuard.clearFlags;

  const onReactionTimeComplete = useCallback(
    async (payload: ReactionTimeResultPayload) => {
      await saveCognitiveTestResult({
        ...payload,
        durationMs: timer.elapsedMs(),
        interrupted: visibilityGuard.interrupted,
      });
      transitionToCompleted();
    },
    [timer, transitionToCompleted, visibilityGuard.interrupted],
  );

  const onNBackComplete = useCallback(
    async (payload: NBackResultPayload) => {
      await saveCognitiveTestResult({
        ...payload,
        durationMs: timer.elapsedMs(),
        interrupted: visibilityGuard.interrupted,
      });
      transitionToCompleted();
    },
    [timer, transitionToCompleted, visibilityGuard.interrupted],
  );

  const onTrailMakingComplete = useCallback(
    async (payload: TrailMakingResultPayload) => {
      for (const partResult of payload.parts) {
        await saveCognitiveTestResult({
          ...partResult,
          durationMs: partResult.completionTimeMs,
          interrupted: visibilityGuard.interrupted,
        });
      }
      transitionToCompleted();
    },
    [transitionToCompleted, visibilityGuard.interrupted],
  );

  const onDigitSpanComplete = useCallback(
    async (payload: DigitSpanResultPayload) => {
      const durationMs = timer.elapsedMs();
      for (const modeResult of payload.results) {
        await saveCognitiveTestResult({
          ...modeResult,
          durationMs,
          interrupted: visibilityGuard.interrupted,
        });
      }
      transitionToCompleted();
    },
    [timer, transitionToCompleted, visibilityGuard.interrupted],
  );

  useLayoutEffect(() => {
    if (!testType) {
      return;
    }
    transitionToInstructions();
    resetTimer();
    clearVisibilityFlags();
  }, [clearVisibilityFlags, resetTimer, testType, transitionToInstructions]);

  if (!testType) {
    return (
      <section className={styles.page}>
        <Card className={styles.infoCard}>
          <h2 className={styles.title}>Unknown test</h2>
          <p className={styles.description}>
            This test route is not recognised. Select a test from the tests page.
          </p>
          <Button onClick={() => navigate("/tests")}>Back to tests</Button>
        </Card>
      </section>
    );
  }

  const openCountdown = stateMachine.state === TestState.COUNTDOWN;
  const interrupted = visibilityGuard.interrupted;
  const invalidated = visibilityGuard.invalidated;

  const startCountdown = () => {
    visibilityGuard.clearFlags();
    stateMachine.transitionToCountdown();
    setCountdownToken((token) => token + 1);
  };

  const onCountdownComplete = () => {
    visibilityGuard.markTestStart();
    timer.start();
    stateMachine.transitionToRunning();
  };

  const onDemoComplete = () => {
    stateMachine.transitionToCompleted();
  };

  const runNextOrExit = () => {
    if (!nextInQueue) {
      navigate("/tests");
      return;
    }

    const params = new URLSearchParams();
    params.set("queue", queue.join(","));
    navigate(`/tests/${nextInQueue}?${params.toString()}`);
  };

  const canLeave = stateMachine.state !== TestState.RUNNING;

  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <h2 className={styles.title}>{TEST_TITLES[testType]}</h2>
        <p className={styles.description}>
          {stateMachine.state === TestState.INSTRUCTIONS
            ? "Read instructions, then begin with a 3-2-1 countdown."
            : stateMachine.state === TestState.RUNNING
              ? "Test is running. Navigation is disabled until complete."
              : stateMachine.state === TestState.COMPLETED
                ? "Session complete. Save and continue."
                : "Preparing test..."}
        </p>
      </header>

      {interrupted ? (
        <Card className={styles.warningCard}>
          <p className={styles.warningText}>
            Tab visibility changed during this session. Results will be flagged as
            interrupted.
          </p>
          {invalidated ? (
            <p className={styles.warningText}>
              Hidden for over 5 seconds. Re-run this test for best validity.
            </p>
          ) : null}
        </Card>
      ) : null}

      {stateMachine.state === TestState.INSTRUCTIONS ? (
        <Card className={styles.infoCard}>
          <h3 className={styles.sectionTitle}>Instructions</h3>
          <p className={styles.description}>{instructionCopyFor(testType)}</p>
          <Button onClick={startCountdown}>Start test</Button>
        </Card>
      ) : null}

      {stateMachine.state === TestState.RUNNING ? (
        testType === "reaction_time" ? (
          <Card className={styles.infoCard}>
            <ReactionTimeTest
              paused={visibilityGuard.paused}
              onComplete={onReactionTimeComplete}
            />
          </Card>
        ) : testType === "n_back" ? (
          <Card className={styles.infoCard}>
            <NBackTest paused={visibilityGuard.paused} onComplete={onNBackComplete} />
          </Card>
        ) : testType === "trail_making" ? (
          <Card className={styles.infoCard}>
            <TrailMakingTest
              paused={visibilityGuard.paused}
              onComplete={onTrailMakingComplete}
            />
          </Card>
        ) : testType === "digit_span" ? (
          <Card className={styles.infoCard}>
            <DigitSpanTest
              paused={visibilityGuard.paused}
              onComplete={onDigitSpanComplete}
            />
          </Card>
        ) : (
          <Card className={styles.infoCard}>
            <h3 className={styles.sectionTitle}>Placeholder runner</h3>
            <p className={styles.description}>
              {TEST_TITLES[testType]} implementation lands in the following task.
            </p>
            <p className={styles.description}>
              Elapsed: {(timer.elapsedMs() / 1000).toFixed(1)}s
            </p>
            <Button onClick={onDemoComplete}>Mark complete</Button>
          </Card>
        )
      ) : null}

      {stateMachine.state === TestState.COMPLETED ? (
        <Card className={styles.infoCard}>
          <h3 className={styles.sectionTitle}>Completed</h3>
          <p className={styles.description}>
            Session duration: {(timer.elapsedMs() / 1000).toFixed(1)}s
          </p>
          <div className={styles.actionsRow}>
            <Button variant="secondary" onClick={startCountdown}>
              Re-run
            </Button>
            <Button onClick={runNextOrExit}>
              {nextInQueue ? `Next: ${TEST_TITLES[nextInQueue]}` : "Save & Close"}
            </Button>
          </div>
        </Card>
      ) : null}

      {canLeave ? (
        <Button variant="ghost" onClick={() => navigate("/tests")}>
          Back to tests
        </Button>
      ) : null}

      <CountdownOverlay
        key={countdownToken}
        open={openCountdown}
        from={3}
        label="Starting test"
        onComplete={onCountdownComplete}
      />
    </section>
  );
}

function parseTestType(value: string | undefined): SupportedTestType | undefined {
  if (!value) {
    return undefined;
  }
  return SUPPORTED_TEST_TYPES.find((item) => item === value);
}

function parseQueue(queueValue: string | null): SupportedTestType[] {
  if (!queueValue) {
    return [];
  }

  return queueValue
    .split(",")
    .map((item) => item.trim())
    .map((item) => parseTestType(item))
    .filter((item): item is SupportedTestType => Boolean(item));
}

function instructionCopyFor(testType: SupportedTestType): string {
  if (testType === "reaction_time") {
    return "Respond as quickly as possible to the visual stimulus. Avoid tapping during catch trials.";
  }
  if (testType === "n_back") {
    return "Press MATCH when the current letter matches the one N positions back.";
  }
  if (testType === "trail_making") {
    return "Connect targets in sequence as quickly and accurately as possible.";
  }
  return "Memorise each digit sequence, then enter it in the requested order.";
}
