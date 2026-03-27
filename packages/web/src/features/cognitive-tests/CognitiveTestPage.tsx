import { useMemo } from "react";
import { Brain } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/Button/Button";
import { Card } from "@/components/Card/Card";
import { useEntries } from "@/db/hooks";
import type {
  CognitiveTestData,
  Entry,
} from "@/types/metrics";
import styles from "@/features/cognitive-tests/CognitiveTestPage.module.css";

type SupportedTestType = "reaction_time" | "n_back" | "trail_making" | "digit_span";

interface TestCardDefinition {
  testType: SupportedTestType;
  title: string;
}

interface TestCardData extends TestCardDefinition {
  summary: string;
  lastTestedLabel: string;
  sparklineValues: number[];
}

const TEST_CARD_DEFINITIONS: TestCardDefinition[] = [
  { testType: "reaction_time", title: "Reaction Time" },
  { testType: "n_back", title: "N-Back" },
  { testType: "trail_making", title: "Trail Making" },
  { testType: "digit_span", title: "Digit Span" },
];

const RUN_ALL_SEQUENCE: SupportedTestType[] = [
  "reaction_time",
  "n_back",
  "trail_making",
  "digit_span",
];

export function CognitiveTestPage() {
  const navigate = useNavigate();
  const entries = useEntries("cognitive-test");

  const testCards = useMemo(() => buildTestCards(entries), [entries]);

  const runAll = () => {
    const params = new URLSearchParams();
    params.set("queue", RUN_ALL_SEQUENCE.join(","));
    params.set("from", "run-all");
    navigate(`/tests/${RUN_ALL_SEQUENCE[0]}?${params.toString()}`);
  };

  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <h2 className={styles.title}>Cognitive Tests</h2>
        <p className={styles.subtitle}>Track attention, working memory, and processing speed.</p>
      </header>

      <Button className={styles.runAllButton} onClick={runAll}>
        Run All Tests
      </Button>

      <div className={styles.cardsGrid}>
        {testCards.map((card) => (
          <Card key={card.testType} className={styles.testCard}>
            <div className={styles.testCardHeader}>
              <h3 className={styles.testName}>{card.title}</h3>
              <Brain size={20} aria-hidden="true" />
            </div>

            <p className={styles.testSummary}>{card.summary}</p>
            <Sparkline values={card.sparklineValues} />
            <p className={styles.testMeta}>{card.lastTestedLabel}</p>

            <Button
              className={styles.startButton}
              onClick={() => navigate(`/tests/${card.testType}`)}
            >
              Start
            </Button>
          </Card>
        ))}
      </div>
    </section>
  );
}

function buildTestCards(entries: Entry[]): TestCardData[] {
  const typedEntries = entries
    .map(toCognitiveEntry)
    .filter((entry): entry is CognitiveEntrySnapshot => Boolean(entry));

  return TEST_CARD_DEFINITIONS.map((definition) => {
    const testEntries = typedEntries.filter(
      (entry) => entry.data.testType === definition.testType,
    );
    const latest = testEntries[0];
    const sparklineValues = testEntries
      .slice(0, 8)
      .map((entry) => valueForSparkline(entry.data))
      .filter((value): value is number => value !== undefined)
      .reverse();

    return {
      ...definition,
      summary: latest ? summaryForResult(latest.data) : "Not yet tested",
      lastTestedLabel: latest
        ? `Last tested ${formatRelativeTime(latest.occurredAt)}`
        : "Last tested: never",
      sparklineValues,
    };
  });
}

interface CognitiveEntrySnapshot {
  id: string;
  occurredAt: number;
  data: CognitiveTestData;
}

function toCognitiveEntry(entry: Entry): CognitiveEntrySnapshot | undefined {
  if (entry.type !== "cognitive-test") {
    return undefined;
  }

  const parsed = parseCognitiveTestData(entry.data);
  if (!parsed) {
    return undefined;
  }

  return {
    id: entry.id,
    occurredAt: entry.occurredAt,
    data: parsed,
  };
}

function parseCognitiveTestData(value: unknown): CognitiveTestData | undefined {
  if (!value || typeof value !== "object") {
    return undefined;
  }

  const data = value as Record<string, unknown>;
  const testType = data.testType;
  if (
    testType === "reaction_time" ||
    testType === "n_back" ||
    testType === "trail_making" ||
    testType === "digit_span"
  ) {
    return data as unknown as CognitiveTestData;
  }

  return undefined;
}

function summaryForResult(result: CognitiveTestData): string {
  if (result.testType === "reaction_time") {
    const cv = Number.isFinite(result.cv) ? result.cv.toFixed(2) : "—";
    return `Median ${Math.round(result.medianRtMs)} ms · CV ${cv}`;
  }

  if (result.testType === "n_back") {
    const accuracyPercent = Math.round(result.accuracy * 100);
    return `d' ${result.dPrime.toFixed(2)} · ${accuracyPercent}% accuracy`;
  }

  if (result.testType === "trail_making") {
    return `Part ${result.part} · ${Math.round(result.completionTimeMs / 1000)}s · Errors ${result.errorCount}`;
  }

  return `${capitalize(result.mode)} max span ${result.maxSpan}`;
}

function valueForSparkline(result: CognitiveTestData): number | undefined {
  if (result.testType === "reaction_time") {
    return result.medianRtMs;
  }
  if (result.testType === "n_back") {
    return result.dPrime;
  }
  if (result.testType === "trail_making") {
    return result.completionTimeMs / 1000;
  }
  if (result.testType === "digit_span") {
    return result.maxSpan;
  }
  return undefined;
}

function formatRelativeTime(timestamp: number): string {
  const deltaMs = Date.now() - timestamp;
  const dayMs = 24 * 60 * 60 * 1000;
  const hourMs = 60 * 60 * 1000;
  if (deltaMs < hourMs) {
    return "less than an hour ago";
  }
  if (deltaMs < dayMs) {
    const hours = Math.max(1, Math.round(deltaMs / hourMs));
    return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  }
  const days = Math.max(1, Math.round(deltaMs / dayMs));
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

function capitalize(value: string): string {
  return value.length === 0 ? value : `${value[0].toUpperCase()}${value.slice(1)}`;
}

interface SparklineProps {
  values: number[];
}

function Sparkline({ values }: SparklineProps) {
  const width = 100;
  const height = 24;
  const baseline = `M0 ${height / 2} L${width} ${height / 2}`;
  const path = useMemo(() => buildSparklinePath(values, width, height), [values]);

  return (
    <svg
      className={styles.sparkline}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="Recent sessions sparkline"
    >
      <path className={styles.sparklineBase} d={baseline} />
      {path ? <path className={styles.sparklineLine} d={path} /> : null}
    </svg>
  );
}

function buildSparklinePath(values: number[], width: number, height: number): string | undefined {
  if (values.length < 2) {
    return undefined;
  }

  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  const spread = maxValue - minValue || 1;

  return values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * width;
      const normalizedY = (value - minValue) / spread;
      const y = height - normalizedY * height;
      return `${index === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(" ");
}

