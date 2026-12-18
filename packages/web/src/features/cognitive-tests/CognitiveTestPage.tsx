import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Play, Zap } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  PageHeader,
} from "@/components/ui";
import { useActiveRegimen, useEntries } from "@/db/hooks";
import { summariseCognitiveResult } from "./results";
import {
  DAILY_BATTERY,
  TEST_LIST,
  type SupportedTestType,
} from "./registry";
import { useNow } from "@/hooks/useNow";
import { formatRelative } from "@/utils/time";
import type { Entry } from "@/types/metrics";
import styles from "./CognitiveTestPage.module.css";

interface TestCard {
  type: SupportedTestType;
  title: string;
  measures: string;
  durationLabel: string;
  cadence: "daily" | "weekly" | "occasional";
  lastLine?: string;
  lastAt?: number;
  history: number[];
  lowerIsBetter: boolean;
}

export function CognitiveTestPage() {
  const navigate = useNavigate();
  const now = useNow(60_000);
  const entries = useEntries("cognitive-test");
  const regimen = useActiveRegimen();

  const cards = useMemo(() => buildCards(entries), [entries]);

  const startQueue = (types: SupportedTestType[]) => {
    if (types.length === 0) {
      return;
    }
    const params = new URLSearchParams({ queue: types.join(",") });
    navigate(`/tests/${types[0]}?${params.toString()}`);
  };

  return (
    <div className={styles.page}>
      <PageHeader title="Tests" />

      <Card padding="lg" className={styles.batteryCard}>
        <CardHeader
          title="Daily check"
          meta="Reaction time · 3 min"
          action={<Badge tone="accent">Recommended</Badge>}
        />
        <p className={styles.batteryText}>
          {regimen
            ? "Responds most to a dose change, least to practice. Run it at the same point after a dose each time."
            : "Responds most to a dose change, least to practice. Set up your medication to track dose timing."}
        </p>
        <Button
          size="lg"
          fullWidth
          icon={<Zap size={18} />}
          onClick={() => startQueue(DAILY_BATTERY)}
        >
          Start daily check
        </Button>
      </Card>

      <section className={styles.listSection} aria-labelledby="all-tests">
        <h3 id="all-tests" className={styles.listTitle}>
          All tests
        </h3>
        <div className={styles.list}>
          {cards.map((card) => (
            <Card key={card.type} className={styles.testCard}>
              <div className={styles.testHead}>
                <div className={styles.testText}>
                  <span className={styles.testTitle}>
                    {card.title}
                    <CadenceBadge cadence={card.cadence} />
                  </span>
                  <span className={styles.testMeasures}>
                    {card.measures} · {card.durationLabel}
                  </span>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Play size={14} />}
                  onClick={() => navigate(`/tests/${card.type}`)}
                >
                  Start
                </Button>
              </div>

              <div className={styles.testFoot}>
                {card.history.length >= 2 ? (
                  <Sparkline
                    values={card.history}
                    lowerIsBetter={card.lowerIsBetter}
                  />
                ) : null}
                <span className={styles.testLast}>
                  {card.lastLine && card.lastAt !== undefined
                    ? `${card.lastLine} · ${formatRelative(card.lastAt, now)}`
                    : "Not run yet"}
                </span>
              </div>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}

function CadenceBadge({ cadence }: { cadence: TestCard["cadence"] }) {
  if (cadence === "daily") {
    return <Badge tone="accent">Daily</Badge>;
  }
  if (cadence === "weekly") {
    return <Badge>Weekly</Badge>;
  }
  return <Badge>Occasional</Badge>;
}

function buildCards(entries: Entry[]): TestCard[] {
  return TEST_LIST.map((definition) => {
    const matching = entries
      .filter((entry) => {
        const data = entry.data as Record<string, unknown>;
        return data?.testType === definition.type;
      })
      .slice(0, 10);

    const latest = matching[0];
    const summary = latest ? summariseCognitiveResult(latest.data) : undefined;

    const history = matching
      .map((entry) => summariseCognitiveResult(entry.data)?.trendValue)
      .filter((value): value is number => value !== undefined)
      .reverse();

    return {
      type: definition.type,
      title: definition.title,
      measures: definition.measures,
      durationLabel: definition.durationLabel,
      cadence: definition.cadence,
      lastLine: summary?.line,
      lastAt: latest?.occurredAt,
      history,
      lowerIsBetter: definition.lowerIsBetter,
    };
  });
}

interface SparklineProps {
  values: number[];
  lowerIsBetter: boolean;
}

function Sparkline({ values, lowerIsBetter }: SparklineProps) {
  const width = 64;
  const height = 20;

  const path = useMemo(() => {
    const min = Math.min(...values);
    const max = Math.max(...values);
    const spread = max - min || 1;

    return values
      .map((value, index) => {
        const x = (index / (values.length - 1)) * width;
        const y = height - ((value - min) / spread) * height;
        return `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(" ");
  }, [values]);

  // Compare the latest against the previous session, in the direction that
  // counts as better for this test.
  const latest = values[values.length - 1]!;
  const previous = values[values.length - 2]!;
  const improved = lowerIsBetter ? latest < previous : latest > previous;

  return (
    <svg
      className={styles.sparkline}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`Last ${values.length} sessions`}
      preserveAspectRatio="none"
    >
      <path
        d={path}
        className={improved ? styles.sparklineGood : styles.sparklineBad}
      />
    </svg>
  );
}
