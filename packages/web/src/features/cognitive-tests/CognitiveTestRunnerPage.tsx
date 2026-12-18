import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Clock, TriangleAlert } from "lucide-react";
import { Badge, Button, EmptyState, IconButton } from "@/components/ui";
import {
  TestState,
  useHighResTimer,
  useNavigationLock,
  useTestStateMachine,
  useVisibilityGuard,
} from "./testUtils";
import { saveCognitiveTestResult } from "./session";
import { TEST_DEFINITIONS, parseTestType, type SupportedTestType } from "./registry";
import { DigitSpanTest, type DigitSpanResultPayload } from "./DigitSpanTest";
import { NBackTest, type NBackResultPayload } from "./NBackTest";
import { ReactionTimeTest, type ReactionTimeResultPayload } from "./ReactionTimeTest";
import { TrailMakingTest, type TrailMakingResultPayload } from "./TrailMakingTest";
import { formatDuration } from "@/utils/time";
import styles from "./CognitiveTestRunnerPage.module.css";

export function CognitiveTestRunnerPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { testType: rawTestType } = useParams();
  const testType = parseTestType(rawTestType);

  const stateMachine = useTestStateMachine(TestState.RUNNING);
  // What the running test reports about itself. The state machine's RUNNING
  // only means the test component is mounted, which is true on its
  // instructions screen too.
  const [testActive, setTestActive] = useState(false);
  useNavigationLock(testActive);
  const timer = useHighResTimer();
  const visibility = useVisibilityGuard({ invalidateAfterMs: 5000 });
  const [isSaving, setIsSaving] = useState(false);

  const queue = useMemo(
    () => parseQueue(searchParams.get("queue")),
    [searchParams],
  );
  const queueIndex = testType ? queue.indexOf(testType) : -1;
  const nextInQueue =
    queueIndex >= 0 && queueIndex < queue.length - 1
      ? queue[queueIndex + 1]
      : undefined;

  const { transitionToRunning, transitionToCompleted } = stateMachine;
  const resetTimer = timer.reset;
  const startTimer = timer.start;
  const clearVisibilityFlags = visibility.clearFlags;
  const markTestStart = visibility.markTestStart;

  // Starting a different test re-arms everything, including when the runner is
  // reused for the next test in a queue.
  useEffect(() => {
    if (!testType) {
      return;
    }
    resetTimer();
    clearVisibilityFlags();
    markTestStart();
    startTimer();
    transitionToRunning();
  }, [
    clearVisibilityFlags,
    markTestStart,
    resetTimer,
    startTimer,
    testType,
    transitionToRunning,
  ]);

  const save = useCallback(
    async (payloads: Parameters<typeof saveCognitiveTestResult>[0][]) => {
      setIsSaving(true);
      try {
        const context = {
          durationMs: timer.elapsedMs(),
          interrupted: visibility.interrupted,
        };
        for (const payload of payloads) {
          await saveCognitiveTestResult(payload, context);
        }
        transitionToCompleted();
      } finally {
        setIsSaving(false);
      }
    },
    [timer, transitionToCompleted, visibility.interrupted],
  );

  const onReactionTimeComplete = useCallback(
    (payload: ReactionTimeResultPayload) => void save([payload]),
    [save],
  );
  const onNBackComplete = useCallback(
    (payload: NBackResultPayload) => void save([payload]),
    [save],
  );
  const onTrailMakingComplete = useCallback(
    (payload: TrailMakingResultPayload) => void save(payload.parts),
    [save],
  );
  const onDigitSpanComplete = useCallback(
    (payload: DigitSpanResultPayload) => void save(payload.results),
    [save],
  );

  if (!testType) {
    return (
      <div className={styles.page}>
        <EmptyState
          title="Unknown test"
          action={<Button onClick={() => navigate("/tests")}>Back to tests</Button>}
        />
      </div>
    );
  }

  const definition = TEST_DEFINITIONS[testType];
  const isRunning = stateMachine.state === TestState.RUNNING;

  const goNext = () => {
    setTestActive(false);
    if (!nextInQueue) {
      navigate("/tests");
      return;
    }
    const params = new URLSearchParams({ queue: queue.join(",") });
    navigate(`/tests/${nextInQueue}?${params.toString()}`);
  };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <IconButton
          label="Leave test"
          onClick={() => navigate("/tests")}
          disabled={testActive}
        >
          <ArrowLeft size={20} aria-hidden="true" />
        </IconButton>
        <div className={styles.headerTitle}>
          <h1 className={styles.title}>{definition.title}</h1>
          {queue.length > 1 ? (
            <span className={styles.queuePosition}>
              {queueIndex + 1} of {queue.length}
            </span>
          ) : null}
        </div>
        {visibility.interrupted ? (
          <Badge
            tone={visibility.invalidated ? "danger" : "warning"}
            icon={<TriangleAlert size={12} />}
          >
            {visibility.invalidated ? "Invalid" : "Interrupted"}
          </Badge>
        ) : (
          <span className={styles.headerSpacer} />
        )}
      </header>

      <main className={styles.body}>
        {isRunning ? (
          testType === "reaction_time" ? (
            <ReactionTimeTest
              paused={visibility.paused}
              onActiveChange={setTestActive}
              onComplete={onReactionTimeComplete}
            />
          ) : testType === "n_back" ? (
            <NBackTest paused={visibility.paused} onActiveChange={setTestActive} onComplete={onNBackComplete} />
          ) : testType === "trail_making" ? (
            <TrailMakingTest
              paused={visibility.paused}
              onActiveChange={setTestActive}
              onComplete={onTrailMakingComplete}
            />
          ) : (
            <DigitSpanTest
              paused={visibility.paused}
              onActiveChange={setTestActive}
              onComplete={onDigitSpanComplete}
            />
          )
        ) : null}

        {stateMachine.state === TestState.COMPLETED ? (
          <div className={styles.done}>
            <EmptyState
              title="Saved"
              description={
                visibility.invalidated
                  ? "The tab was hidden for a while, so this result is flagged. Consider running it again."
                  : undefined
              }
            />
            <p className={styles.doneMeta}>
              <Clock size={14} aria-hidden="true" />
              {formatDuration(timer.elapsedMs())}
            </p>
            <div className={styles.doneActions}>
              <Button
                variant="secondary"
                disabled={isSaving}
                onClick={() => {
                  clearVisibilityFlags();
                  resetTimer();
                  markTestStart();
                  startTimer();
                  transitionToRunning();
                }}
              >
                Run again
              </Button>
              <Button disabled={isSaving} onClick={goNext}>
                {nextInQueue
                  ? `Next: ${TEST_DEFINITIONS[nextInQueue].title}`
                  : "Done"}
              </Button>
            </div>
          </div>
        ) : null}
      </main>

    </div>
  );
}

function parseQueue(value: string | null): SupportedTestType[] {
  if (!value) {
    return [];
  }
  return value
    .split(",")
    .map((item) => parseTestType(item.trim()))
    .filter((item): item is SupportedTestType => item !== undefined);
}
