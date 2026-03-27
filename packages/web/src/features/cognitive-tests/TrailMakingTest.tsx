import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/Button/Button";
import type { CognitiveTestPart, TrailMakingResult } from "@/types/metrics";
import styles from "./TrailMakingTest.module.css";

const MIN_BOARD_SIZE = 300;
const EDGE_PADDING_PX = 30;
const PRACTICE_CIRCLE_COUNT = 5;
const TEST_CIRCLE_COUNT = 25;
const TARGET_CROSSINGS = 3;
const WRONG_FLASH_MS = 180;

interface Point {
  x: number;
  y: number;
}

interface RoundDefinition {
  part: CognitiveTestPart;
  isPractice: boolean;
  labels: string[];
}

interface LayoutData {
  points: Point[];
  size: number;
  radius: number;
  crossingCount: number;
}

type BetweenStep = "afterPartAPractice" | "afterPartATest" | "afterPartBPractice";
type UiPhase = "instructions" | "running" | "between" | "results";

export type TrailMakingPartResultPayload = Omit<
  TrailMakingResult,
  "durationMs" | "interrupted"
>;

export interface TrailMakingResultPayload {
  parts: TrailMakingPartResultPayload[];
  ratioBA?: number;
}

interface TrailMakingTestProps {
  paused: boolean;
  onComplete: (payload: TrailMakingResultPayload) => void;
}

export function TrailMakingTest({ paused, onComplete }: TrailMakingTestProps) {
  const [uiPhase, setUiPhase] = useState<UiPhase>("instructions");
  const [betweenStep, setBetweenStep] = useState<BetweenStep | null>(null);
  const [currentRound, setCurrentRound] = useState<RoundDefinition | null>(null);
  const [partResults, setPartResults] = useState<TrailMakingPartResultPayload[]>([]);
  const [boardSize, setBoardSize] = useState(MIN_BOARD_SIZE);
  const [layout, setLayout] = useState<LayoutData | null>(null);
  const [nextIndex, setNextIndex] = useState(0);
  const [errorCount, setErrorCount] = useState(0);
  const [segmentTimesMs, setSegmentTimesMs] = useState<number[]>([]);
  const [pointerPos, setPointerPos] = useState<Point | null>(null);
  const [wrongFlashIndex, setWrongFlashIndex] = useState<number | null>(null);

  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const roundStartAtRef = useRef<number | null>(null);
  const lastCorrectAtRef = useRef<number | null>(null);
  const wrongFlashTimerRef = useRef<number | null>(null);

  const sortedResults = useMemo(
    () =>
      [...partResults].sort((a, b) => {
        if (a.part === b.part) {
          return 0;
        }
        return a.part === "A" ? -1 : 1;
      }),
    [partResults],
  );

  const partAResult = useMemo(
    () => sortedResults.find((result) => result.part === "A"),
    [sortedResults],
  );
  const partBResult = useMemo(
    () => sortedResults.find((result) => result.part === "B"),
    [sortedResults],
  );

  const ratioBA = useMemo(() => {
    if (!partAResult || !partBResult || partAResult.completionTimeMs <= 0) {
      return undefined;
    }
    return partBResult.completionTimeMs / partAResult.completionTimeMs;
  }, [partAResult, partBResult]);

  useEffect(() => {
    const node = canvasWrapRef.current;
    if (!node) {
      return undefined;
    }

    const observer = new ResizeObserver((entries) => {
      const first = entries[0];
      if (!first) {
        return;
      }
      const size = Math.max(
        MIN_BOARD_SIZE,
        Math.floor(Math.min(first.contentRect.width, first.contentRect.height || first.contentRect.width)),
      );
      setBoardSize(size);
    });

    observer.observe(node);
    return () => {
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (wrongFlashTimerRef.current !== null) {
        window.clearTimeout(wrongFlashTimerRef.current);
        wrongFlashTimerRef.current = null;
      }
    };
  }, []);

  const flashWrong = useCallback((index: number) => {
    setWrongFlashIndex(index);
    if (wrongFlashTimerRef.current !== null) {
      window.clearTimeout(wrongFlashTimerRef.current);
    }
    wrongFlashTimerRef.current = window.setTimeout(() => {
      wrongFlashTimerRef.current = null;
      setWrongFlashIndex(null);
    }, WRONG_FLASH_MS);
  }, []);

  const startRound = useCallback((round: RoundDefinition) => {
    setCurrentRound(round);
    setUiPhase("running");
    setBetweenStep(null);
    setLayout(null);
    setNextIndex(0);
    setErrorCount(0);
    setSegmentTimesMs([]);
    setPointerPos(null);
    setWrongFlashIndex(null);
    roundStartAtRef.current = null;
    lastCorrectAtRef.current = null;
  }, []);

  const completeRound = useCallback(
    (completionTimeMs: number) => {
      if (!currentRound) {
        return;
      }

      if (currentRound.isPractice) {
        setUiPhase("between");
        setCurrentRound(null);
        setBetweenStep(
          currentRound.part === "A" ? "afterPartAPractice" : "afterPartBPractice",
        );
        return;
      }

      const result: TrailMakingPartResultPayload = {
        testType: "trail_making",
        part: currentRound.part,
        completionTimeMs,
        errorCount,
        segmentTimesMs,
        circleCount: currentRound.labels.length,
      };

      setPartResults((prev) => {
        const withoutPart = prev.filter((entry) => entry.part !== result.part);
        return [...withoutPart, result];
      });

      if (currentRound.part === "A") {
        setUiPhase("between");
        setBetweenStep("afterPartATest");
      } else {
        setUiPhase("results");
        setBetweenStep(null);
      }
      setCurrentRound(null);
    },
    [currentRound, errorCount, segmentTimesMs],
  );

  useEffect(() => {
    if (uiPhase !== "running" || !currentRound) {
      return;
    }
    const generated = buildLayout({
      size: boardSize,
      count: currentRound.labels.length,
      paddingPx: EDGE_PADDING_PX,
    });
    setLayout(generated);
  }, [boardSize, currentRound, uiPhase]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !layout || !currentRound) {
      return;
    }
    drawBoard({
      canvas,
      layout,
      labels: currentRound.labels,
      nextIndex,
      pointerPos,
      wrongFlashIndex,
    });
  }, [currentRound, layout, nextIndex, pointerPos, wrongFlashIndex]);

  const canvasPointFromEvent = useCallback(
    (ev: React.PointerEvent<HTMLCanvasElement>): Point | null => {
      if (!layout) {
        return null;
      }
      const rect = ev.currentTarget.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        return null;
      }
      const x = ((ev.clientX - rect.left) / rect.width) * layout.size;
      const y = ((ev.clientY - rect.top) / rect.height) * layout.size;
      return { x, y };
    },
    [layout],
  );

  const onCanvasPointerMove = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    if (uiPhase !== "running" || paused) {
      return;
    }
    const point = canvasPointFromEvent(ev);
    if (!point) {
      return;
    }
    setPointerPos(point);
  };

  const onCanvasPointerLeave = () => {
    setPointerPos(null);
  };

  const onCanvasPointerDown = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    if (paused || uiPhase !== "running" || !currentRound || !layout) {
      return;
    }
    const point = canvasPointFromEvent(ev);
    if (!point) {
      return;
    }
    setPointerPos(point);
    const hitIndex = findHitCircle(point, layout.points, layout.radius);
    if (hitIndex < 0) {
      return;
    }
    if (hitIndex !== nextIndex) {
      setErrorCount((count) => count + 1);
      flashWrong(hitIndex);
      return;
    }

    const now = performance.now();
    if (roundStartAtRef.current === null) {
      roundStartAtRef.current = now;
    }
    if (lastCorrectAtRef.current !== null) {
      const deltaMs = now - lastCorrectAtRef.current;
      setSegmentTimesMs((values) => [...values, deltaMs]);
    }
    lastCorrectAtRef.current = now;

    const advanced = nextIndex + 1;
    setNextIndex(advanced);
    if (advanced >= currentRound.labels.length) {
      const completionTimeMs = now - (roundStartAtRef.current ?? now);
      completeRound(completionTimeMs);
    }
  };

  const onSaveAndFinish = () => {
    if (sortedResults.length === 0) {
      return;
    }
    onComplete({
      parts: sortedResults,
      ratioBA,
    });
  };

  const restartFromPartA = () => {
    setPartResults([]);
    setBetweenStep(null);
    setCurrentRound(null);
    setUiPhase("instructions");
  };

  if (uiPhase === "instructions") {
    return (
      <div className={styles.root}>
        <div className={styles.instructions}>
          <p className={styles.hint}>
            Complete circles in order as quickly and accurately as possible. Each part
            starts with a 5-target practice round before the scored test.
          </p>
          <ul className={styles.rules}>
            <li>Part A: tap numbers in order (1 to 25).</li>
            <li>
              Part B: alternate number and letter (1, A, 2, B, ... 13).
            </li>
            <li>Timer starts on first correct tap and stops on the final target.</li>
            <li>Wrong taps increase error count and flash red briefly.</li>
          </ul>
          <Button
            onClick={() =>
              startRound({
                part: "A",
                isPractice: true,
                labels: buildPartLabels("A", PRACTICE_CIRCLE_COUNT),
              })
            }
          >
            Start Part A practice
          </Button>
        </div>
      </div>
    );
  }

  if (uiPhase === "between" && betweenStep) {
    return (
      <div className={styles.root}>
        <div className={styles.resultsBlock}>
          {betweenStep === "afterPartAPractice" ? (
            <>
              <h3 className={styles.resultsTitle}>Practice complete: Part A</h3>
              <p className={styles.hint}>
                The scored Part A test uses 25 numbered circles.
              </p>
              <div className={styles.actionsRow}>
                <Button
                  onClick={() =>
                    startRound({
                      part: "A",
                      isPractice: false,
                      labels: buildPartLabels("A", TEST_CIRCLE_COUNT),
                    })
                  }
                >
                  Start Part A test
                </Button>
              </div>
            </>
          ) : null}

          {betweenStep === "afterPartATest" ? (
            <>
              <h3 className={styles.resultsTitle}>Part A complete</h3>
              {partAResult ? <PartResultBlock result={partAResult} /> : null}
              <p className={styles.hint}>
                Continue with Part B (practice then test), or skip Part B and finish now.
              </p>
              <div className={styles.actionsRow}>
                <Button
                  onClick={() =>
                    startRound({
                      part: "B",
                      isPractice: true,
                      labels: buildPartLabels("B", PRACTICE_CIRCLE_COUNT),
                    })
                  }
                >
                  Start Part B practice
                </Button>
                <Button variant="secondary" onClick={() => setUiPhase("results")}>
                  Skip Part B
                </Button>
              </div>
            </>
          ) : null}

          {betweenStep === "afterPartBPractice" ? (
            <>
              <h3 className={styles.resultsTitle}>Practice complete: Part B</h3>
              <p className={styles.hint}>
                The scored Part B test uses 25 alternating number/letter targets.
              </p>
              <div className={styles.actionsRow}>
                <Button
                  onClick={() =>
                    startRound({
                      part: "B",
                      isPractice: false,
                      labels: buildPartLabels("B", TEST_CIRCLE_COUNT),
                    })
                  }
                >
                  Start Part B test
                </Button>
              </div>
            </>
          ) : null}
        </div>
      </div>
    );
  }

  if (uiPhase === "results") {
    return (
      <div className={styles.root}>
        <div className={styles.resultsBlock}>
          <h3 className={styles.resultsTitle}>Trail Making Results</h3>
          {sortedResults.length === 0 ? (
            <p className={styles.hint}>No scored parts completed yet.</p>
          ) : (
            <>
              {sortedResults.map((result) => (
                <PartResultBlock key={result.part} result={result} />
              ))}
              {ratioBA !== undefined ? (
                <p className={styles.hint}>
                  B/A ratio:{" "}
                  <span className={styles.ratioHighlight}>{ratioBA.toFixed(2)}</span>
                </p>
              ) : null}
            </>
          )}
          <div className={styles.actionsRow}>
            <Button onClick={onSaveAndFinish} disabled={sortedResults.length === 0}>
              Save and finish
            </Button>
            <Button variant="secondary" onClick={restartFromPartA}>
              Restart
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const labels = currentRound?.labels ?? [];
  const displayTarget = Math.min(nextIndex + 1, labels.length);
  const isPractice = currentRound?.isPractice ?? false;
  const roundPart = currentRound?.part ?? "A";

  return (
    <div className={styles.root}>
      {paused ? (
        <div className={styles.banner} role="status">
          Paused — tab not visible. Resume to continue.
        </div>
      ) : null}

      <div className={styles.statsRow}>
        <span>
          {isPractice ? "Practice" : "Test"} · Part {roundPart}
        </span>
        <span>
          Target {displayTarget}/{labels.length}
        </span>
        <span>Errors {errorCount}</span>
        {layout ? <span>Layout crossings {layout.crossingCount}</span> : null}
      </div>

      <div
        ref={canvasWrapRef}
        className={`${styles.canvasWrap} ${wrongFlashIndex !== null ? styles.canvasWrapError : ""}`}
      >
        {layout ? (
          <canvas
            ref={canvasRef}
            className={styles.canvas}
            onPointerMove={onCanvasPointerMove}
            onPointerLeave={onCanvasPointerLeave}
            onPointerDown={onCanvasPointerDown}
            role="img"
            aria-label={`Trail Making Part ${roundPart} ${isPractice ? "practice" : "test"}`}
          />
        ) : (
          <div className={styles.canvasLoading}>Generating target layout…</div>
        )}
      </div>
    </div>
  );
}

function PartResultBlock({ result }: { result: TrailMakingPartResultPayload }) {
  const labels = buildPartLabels(result.part, result.circleCount);

  return (
    <section className={styles.partBlock}>
      <h4 className={styles.partTitle}>Part {result.part}</h4>
      <div className={styles.resultsGrid}>
        <span>Completion: {(result.completionTimeMs / 1000).toFixed(2)}s</span>
        <span>Errors: {result.errorCount}</span>
        <span>Segments: {result.segmentTimesMs.length}</span>
      </div>
      <ol className={styles.segmentList}>
        {result.segmentTimesMs.map((value, index) => (
          <li key={`${result.part}-${index}`} className={styles.segmentItem}>
            {labels[index]}→{labels[index + 1]}: {value.toFixed(0)} ms
          </li>
        ))}
      </ol>
    </section>
  );
}

function buildPartLabels(part: CognitiveTestPart, count: number): string[] {
  if (part === "A") {
    return Array.from({ length: count }, (_, index) => String(index + 1));
  }
  return Array.from({ length: count }, (_, index) => {
    const position = index + 1;
    if (position % 2 === 1) {
      return String(Math.ceil(position / 2));
    }
    const letterIndex = position / 2 - 1;
    return String.fromCharCode("A".charCodeAt(0) + letterIndex);
  });
}

function buildLayout(options: {
  size: number;
  count: number;
  paddingPx: number;
}): LayoutData {
  const { size, count, paddingPx } = options;
  const radius = computeCircleRadius(size, count);
  const baseMinDistance = computeMinDistance(size, count, radius);

  let bestPoints: Point[] | null = null;
  let bestCrossings = Number.POSITIVE_INFINITY;

  for (let attempt = 0; attempt < 320; attempt++) {
    const minDistance = Math.max(
      radius * 1.5,
      baseMinDistance * (attempt < 200 ? 1 : 0.92),
    );
    const points = samplePointLayout({
      count,
      size,
      paddingPx,
      minDistance,
    });
    if (!points) {
      continue;
    }
    const crossingCount = countPathCrossings(points);
    if (crossingCount < bestCrossings) {
      bestPoints = points;
      bestCrossings = crossingCount;
    }
    if (crossingCount <= TARGET_CROSSINGS) {
      break;
    }
  }

  if (!bestPoints) {
    bestPoints = gridFallbackLayout({ count, size, paddingPx });
    bestCrossings = countPathCrossings(bestPoints);
  }

  return {
    points: bestPoints,
    size,
    radius,
    crossingCount: bestCrossings,
  };
}

function computeCircleRadius(size: number, count: number): number {
  const scale = count <= PRACTICE_CIRCLE_COUNT ? 0.068 : 0.043;
  return clamp(size * scale, 11, 24);
}

function computeMinDistance(size: number, count: number, radius: number): number {
  const usable = Math.max(1, size - EDGE_PADDING_PX * 2);
  const densitySpacing = Math.sqrt((usable * usable) / Math.max(1, count));
  return Math.max(radius * 1.85, densitySpacing * 0.7);
}

function samplePointLayout(options: {
  count: number;
  size: number;
  paddingPx: number;
  minDistance: number;
}): Point[] | null {
  const { count, size, paddingPx, minDistance } = options;
  const points: Point[] = [];
  const minDistSq = minDistance * minDistance;
  const min = paddingPx;
  const max = size - paddingPx;

  for (let index = 0; index < count; index++) {
    let placed = false;
    for (let attempt = 0; attempt < 1500; attempt++) {
      const candidate: Point = {
        x: min + Math.random() * (max - min),
        y: min + Math.random() * (max - min),
      };
      const valid = points.every((point) => {
        const dx = point.x - candidate.x;
        const dy = point.y - candidate.y;
        return dx * dx + dy * dy >= minDistSq;
      });
      if (!valid) {
        continue;
      }
      points.push(candidate);
      placed = true;
      break;
    }
    if (!placed) {
      return null;
    }
  }

  return points;
}

function gridFallbackLayout(options: {
  count: number;
  size: number;
  paddingPx: number;
}): Point[] {
  const { count, size, paddingPx } = options;
  const cols = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / cols);
  const usable = size - paddingPx * 2;
  const points: Point[] = [];

  for (let index = 0; index < count; index++) {
    const row = Math.floor(index / cols);
    const col = index % cols;
    const xBase =
      cols === 1 ? size / 2 : paddingPx + (col / (cols - 1)) * usable;
    const yBase =
      rows === 1 ? size / 2 : paddingPx + (row / (rows - 1)) * usable;
    const jitter = Math.min(12, usable * 0.03);
    points.push({
      x: xBase + (Math.random() * 2 - 1) * jitter,
      y: yBase + (Math.random() * 2 - 1) * jitter,
    });
  }

  return points;
}

function countPathCrossings(points: Point[]): number {
  if (points.length < 4) {
    return 0;
  }
  let crossings = 0;
  for (let i = 0; i < points.length - 1; i++) {
    for (let j = i + 2; j < points.length - 1; j++) {
      const a = points[i];
      const b = points[i + 1];
      const c = points[j];
      const d = points[j + 1];
      if (!a || !b || !c || !d) {
        continue;
      }
      if (segmentsIntersect(a, b, c, d)) {
        crossings += 1;
      }
    }
  }
  return crossings;
}

function orientation(a: Point, b: Point, c: Point): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function onSegment(a: Point, b: Point, c: Point): boolean {
  return (
    c.x >= Math.min(a.x, b.x) &&
    c.x <= Math.max(a.x, b.x) &&
    c.y >= Math.min(a.y, b.y) &&
    c.y <= Math.max(a.y, b.y)
  );
}

function segmentsIntersect(a: Point, b: Point, c: Point, d: Point): boolean {
  const o1 = orientation(a, b, c);
  const o2 = orientation(a, b, d);
  const o3 = orientation(c, d, a);
  const o4 = orientation(c, d, b);
  const epsilon = 1e-6;

  if (Math.abs(o1) <= epsilon && onSegment(a, b, c)) {
    return true;
  }
  if (Math.abs(o2) <= epsilon && onSegment(a, b, d)) {
    return true;
  }
  if (Math.abs(o3) <= epsilon && onSegment(c, d, a)) {
    return true;
  }
  if (Math.abs(o4) <= epsilon && onSegment(c, d, b)) {
    return true;
  }

  return (o1 > 0) !== (o2 > 0) && (o3 > 0) !== (o4 > 0);
}

function findHitCircle(point: Point, circles: Point[], radius: number): number {
  const radiusSq = radius * radius;
  for (let index = 0; index < circles.length; index++) {
    const circle = circles[index];
    if (!circle) {
      continue;
    }
    const dx = point.x - circle.x;
    const dy = point.y - circle.y;
    if (dx * dx + dy * dy <= radiusSq) {
      return index;
    }
  }
  return -1;
}

function drawBoard(options: {
  canvas: HTMLCanvasElement;
  layout: LayoutData;
  labels: string[];
  nextIndex: number;
  pointerPos: Point | null;
  wrongFlashIndex: number | null;
}): void {
  const { canvas, layout, labels, nextIndex, pointerPos, wrongFlashIndex } = options;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }

  const dpr = window.devicePixelRatio || 1;
  const width = Math.floor(layout.size * dpr);
  const height = Math.floor(layout.size * dpr);

  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, layout.size, layout.size);

  const theme = readThemeColors();

  if (nextIndex > 1) {
    ctx.beginPath();
    ctx.lineWidth = 3;
    ctx.strokeStyle = theme.accent;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    const first = layout.points[0];
    if (first) {
      ctx.moveTo(first.x, first.y);
      for (let i = 1; i < nextIndex; i++) {
        const point = layout.points[i];
        if (!point) {
          continue;
        }
        ctx.lineTo(point.x, point.y);
      }
      ctx.stroke();
    }
  }

  if (nextIndex > 0 && nextIndex < layout.points.length && pointerPos) {
    const anchor = layout.points[nextIndex - 1];
    if (anchor) {
      ctx.beginPath();
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 2;
      ctx.strokeStyle = theme.accentMuted;
      ctx.moveTo(anchor.x, anchor.y);
      ctx.lineTo(pointerPos.x, pointerPos.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  const fontSize = Math.max(12, Math.round(layout.radius * 0.8));
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `600 ${fontSize}px sans-serif`;

  for (let index = 0; index < layout.points.length; index++) {
    const point = layout.points[index];
    if (!point) {
      continue;
    }
    const isCompleted = index < nextIndex;
    const isCurrent = index === nextIndex;
    const isWrong = wrongFlashIndex === index;

    ctx.beginPath();
    ctx.arc(point.x, point.y, layout.radius, 0, Math.PI * 2);

    if (isWrong) {
      ctx.fillStyle = theme.dangerMuted;
      ctx.strokeStyle = theme.danger;
    } else if (isCompleted) {
      ctx.fillStyle = theme.successMuted;
      ctx.strokeStyle = theme.success;
    } else if (isCurrent) {
      ctx.fillStyle = theme.accentMuted;
      ctx.strokeStyle = theme.accent;
    } else {
      ctx.fillStyle = theme.bgSecondary;
      ctx.strokeStyle = theme.border;
    }
    ctx.lineWidth = isCurrent ? 2.5 : 1.5;
    ctx.fill();
    ctx.stroke();

    const label = labels[index];
    if (!label) {
      continue;
    }
    ctx.fillStyle = theme.textPrimary;
    ctx.fillText(label, point.x, point.y + 0.5);
  }
}

function readThemeColors(): {
  accent: string;
  accentMuted: string;
  success: string;
  successMuted: string;
  danger: string;
  dangerMuted: string;
  bgSecondary: string;
  border: string;
  textPrimary: string;
} {
  const computed = window.getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string): string =>
    computed.getPropertyValue(name).trim() || fallback;

  return {
    accent: read("--color-accent", "#6c8cbf"),
    accentMuted: read("--color-accent-muted", "rgba(108, 140, 191, 0.15)"),
    success: read("--color-success", "#50a060"),
    successMuted: read("--color-success-muted", "rgba(80, 160, 96, 0.15)"),
    danger: read("--color-danger", "#c45050"),
    dangerMuted: read("--color-danger-muted", "rgba(196, 80, 80, 0.15)"),
    bgSecondary: read("--color-bg-secondary", "#1a1a1a"),
    border: read("--color-border", "#2a2a2a"),
    textPrimary: read("--color-text-primary", "#f0f0f0"),
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
