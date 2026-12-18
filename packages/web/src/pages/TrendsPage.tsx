import { useEffect, useMemo, useState } from "react";
import {
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Card,
  CardHeader,
  EmptyState,
  PageHeader,
  SegmentedControl,
  Select,
  StatList,
  StatRow,
} from "@/components/ui";
import {
  BloodPressureTrendChart,
  HeartRateTrendChart,
  WeightTrendChart,
} from "@/components/charts/Chart";
import { useEntries, useSetting } from "@/db/hooks";
import {
  DEFAULT_WEIGHT_UNIT,
  getDisplayWeightValue,
  resolveDisplayWeightUnit,
  type WeightUnitLike,
} from "@/features/settings/measurement";
import type { Entry } from "@/types/metrics";
import styles from "@/pages/TrendsPage.module.css";

type TrendsMetricType =
  | "blood-pressure"
  | "heart-rate"
  | "weight"
  | "cognitive-tests";
type CognitiveTrendType = "reaction_time" | "n_back" | "trail_making" | "digit_span";
type RangeOption = "7d" | "30d" | "90d" | "all";

const METRIC_OPTIONS = [
  { value: "blood-pressure", label: "Blood pressure" },
  { value: "heart-rate", label: "Heart rate" },
  { value: "weight", label: "Weight" },
  { value: "cognitive-tests", label: "Cognitive tests" },
];

const COGNITIVE_TEST_OPTIONS = [
  { value: "reaction_time", label: "Reaction time" },
  { value: "n_back", label: "N-back" },
  { value: "trail_making", label: "Trail making" },
  { value: "digit_span", label: "Digit span" },
];

const RANGE_OPTIONS = [
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
  { value: "all", label: "All" },
];

export function TrendsPage() {
  const entries = useEntries();
  const displayWeightUnitSetting = useSetting<"kg" | "lbs">("weightUnit");
  const displayWeightUnit = resolveDisplayWeightUnit(
    displayWeightUnitSetting?.value ?? DEFAULT_WEIGHT_UNIT,
  );
  const [metricType, setMetricType] = useState<TrendsMetricType>("blood-pressure");
  const [cognitiveType, setCognitiveType] = useState<CognitiveTrendType>("reaction_time");
  const [range, setRange] = useState<RangeOption>("30d");
  const now = Date.now();
  const from = rangeStart(range, now);

  const inRangeEntries = useMemo(
    () =>
      entries.filter((entry) => {
        if (entry.occurredAt > now) {
          return false;
        }
        if (from === null) {
          return true;
        }
        return entry.occurredAt >= from;
      }),
    [entries, from, now],
  );

  useEffect(() => {
    if (metricType !== "cognitive-tests" && cognitiveType !== "reaction_time") {
      setCognitiveType("reaction_time");
    }
  }, [cognitiveType, metricType]);

  const bpData = useMemo(() => buildBloodPressureSeries(inRangeEntries), [inRangeEntries]);
  const weightData = useMemo(
    () => buildWeightSeries(inRangeEntries, displayWeightUnit),
    [displayWeightUnit, inRangeEntries],
  );
  const heartRateData = useMemo(
    () => buildHeartRateSeries(inRangeEntries),
    [inRangeEntries],
  );
  const cognitiveData = useMemo(() => buildCognitiveSeries(inRangeEntries), [inRangeEntries]);

  const stats = useMemo(
    () =>
      buildMetricStats(
        metricType,
        cognitiveType,
        bpData,
        weightData,
        heartRateData,
        cognitiveData,
      ),
    [bpData, cognitiveData, cognitiveType, heartRateData, metricType, weightData],
  );

  const hasSelectedMetricData = useMemo(() => {
    if (metricType === "blood-pressure") {
      return bpData.length > 0;
    }
    if (metricType === "heart-rate") {
      return heartRateData.length > 0;
    }
    if (metricType === "weight") {
      return weightData.length > 0;
    }
    if (cognitiveType === "reaction_time") {
      return cognitiveData.reactionTime.length > 0;
    }
    if (cognitiveType === "n_back") {
      return cognitiveData.nBack.length > 0;
    }
    if (cognitiveType === "trail_making") {
      return cognitiveData.trailMaking.length > 0 || cognitiveData.trailRatio.length > 0;
    }
    return cognitiveData.digitSpan.length > 0;
  }, [
    bpData.length,
    cognitiveData,
    cognitiveType,
    heartRateData.length,
    metricType,
    weightData.length,
  ]);

  return (
    <section className={styles.page}>
      <PageHeader title="Trends" />

      <SegmentedControl
        label="Range"
        value={range}
        options={RANGE_OPTIONS}
        onChange={(value) => setRange(asRangeOption(value))}
        fullWidth
      />

      <div className={styles.controls}>
        <Select
          label="Metric"
          value={metricType}
          onChange={(value) => setMetricType(asMetricType(value))}
          options={METRIC_OPTIONS}
        />
        {metricType === "cognitive-tests" ? (
          <Select
            label="Test"
            value={cognitiveType}
            onChange={(value) => setCognitiveType(asCognitiveType(value))}
            options={COGNITIVE_TEST_OPTIONS}
          />
        ) : null}
      </div>

      {hasSelectedMetricData ? (
        <Card className={styles.chartCard}>
          {metricType === "blood-pressure" ? (
            <BloodPressureTrendChart data={bpData} />
          ) : null}
          {metricType === "heart-rate" ? (
            <HeartRateTrendChart data={heartRateData} />
          ) : null}
          {metricType === "weight" ? <WeightTrendChart data={weightData} /> : null}
          {metricType === "cognitive-tests" && cognitiveType === "reaction_time" ? (
            <ReactionTimeTrendChart data={cognitiveData.reactionTime} />
          ) : null}
          {metricType === "cognitive-tests" && cognitiveType === "n_back" ? (
            <NBackTrendChart data={cognitiveData.nBack} />
          ) : null}
          {metricType === "cognitive-tests" && cognitiveType === "trail_making" ? (
            <TrailMakingTrendCharts
              partData={cognitiveData.trailMaking}
              ratioData={cognitiveData.trailRatio}
            />
          ) : null}
          {metricType === "cognitive-tests" && cognitiveType === "digit_span" ? (
            <DigitSpanTrendChart data={cognitiveData.digitSpan} />
          ) : null}
          {metricType === "cognitive-tests" ? (
            <p className={styles.baselineHint}>
              Baseline period highlighted for the first five sessions.
            </p>
          ) : null}
        </Card>
      ) : (
        <Card>
          <EmptyState title="Nothing logged in this range" size="sm" />
        </Card>
      )}

      {stats.length > 0 ? (
        <Card>
          <CardHeader title="Summary" />
          <StatList>
            {stats.map((stat) => (
              <StatRow key={stat.label} label={stat.label} value={stat.value} />
            ))}
          </StatList>
        </Card>
      ) : null}
    </section>
  );
}

interface BloodPressurePoint {
  occurredAt: number;
  label: string;
  systolic: number;
  diastolic: number;
  baseline: number;
  band: number;
}

interface WeightPoint {
  occurredAt: number;
  label: string;
  value: number;
}

interface HeartRatePoint {
  occurredAt: number;
  label: string;
  bpm: number;
}

interface ReactionTimePoint {
  occurredAt: number;
  label: string;
  medianRtMs: number;
  cv: number;
  sessionIndex: number;
}

interface NBackPoint {
  occurredAt: number;
  label: string;
  dPrime: number;
  accuracyPct: number;
  sessionIndex: number;
}

interface TrailMakingPoint {
  occurredAt: number;
  label: string;
  partASeconds: number | null;
  partBSeconds: number | null;
  sessionIndex: number;
}

interface TrailRatioPoint {
  occurredAt: number;
  label: string;
  ratio: number;
  sessionIndex: number;
}

interface DigitSpanPoint {
  occurredAt: number;
  label: string;
  forwardSpan: number | null;
  backwardSpan: number | null;
  sessionIndex: number;
}

interface CognitiveSeries {
  reactionTime: ReactionTimePoint[];
  nBack: NBackPoint[];
  trailMaking: TrailMakingPoint[];
  trailRatio: TrailRatioPoint[];
  digitSpan: DigitSpanPoint[];
}

interface SummaryStat {
  label: string;
  value: string;
}

interface CognitiveSnapshot {
  testType: CognitiveTrendType;
  occurredAt: number;
  data: Record<string, unknown>;
}

function asMetricType(value: string): TrendsMetricType {
  if (value === "weight" || value === "blood-pressure" || value === "cognitive-tests") {
    return value;
  }
  return "blood-pressure";
}

function asCognitiveType(value: string): CognitiveTrendType {
  if (
    value === "reaction_time" ||
    value === "n_back" ||
    value === "trail_making" ||
    value === "digit_span"
  ) {
    return value;
  }
  return "reaction_time";
}

function asRangeOption(value: string): RangeOption {
  if (value === "7d" || value === "30d" || value === "90d" || value === "all") {
    return value;
  }
  return "30d";
}

function rangeStart(range: RangeOption, now: number): number | null {
  const dayMillis = 24 * 60 * 60 * 1000;
  if (range === "all") {
    return null;
  }
  if (range === "7d") {
    return now - 7 * dayMillis;
  }
  if (range === "30d") {
    return now - 30 * dayMillis;
  }
  return now - 90 * dayMillis;
}

function buildBloodPressureSeries(entries: Entry[]): BloodPressurePoint[] {
  return entries
    .filter((entry) => entry.type === "blood-pressure")
    .map((entry) => {
      const systolic = asNumber((entry.data as Record<string, unknown>).systolic);
      const diastolic = asNumber((entry.data as Record<string, unknown>).diastolic);
      return {
        occurredAt: entry.occurredAt,
        label: formatChartLabel(entry.occurredAt),
        systolic: systolic ?? Number.NaN,
        diastolic: diastolic ?? Number.NaN,
        baseline: diastolic ?? Number.NaN,
        band:
          systolic !== undefined && diastolic !== undefined
            ? Math.max(systolic - diastolic, 0)
            : Number.NaN,
      };
    })
    .filter(
      (point) =>
        Number.isFinite(point.systolic) &&
        Number.isFinite(point.diastolic) &&
        Number.isFinite(point.baseline) &&
        Number.isFinite(point.band),
    )
    .sort((left, right) => left.occurredAt - right.occurredAt);
}

function buildWeightSeries(
  entries: Entry[],
  displayWeightUnit: WeightUnitLike,
): WeightPoint[] {
  return entries
    .filter((entry) => entry.type === "weight")
    .map((entry) => {
      const data = entry.data as Record<string, unknown>;
      const storedUnit = asWeightUnit(data.unit);
      const rawValue = asNumber(data.value);
      const value =
        rawValue === undefined || storedUnit === undefined
          ? Number.NaN
          : getDisplayWeightValue(rawValue, storedUnit, displayWeightUnit);
      return {
        occurredAt: entry.occurredAt,
        label: formatChartLabel(entry.occurredAt),
        value,
      };
    })
    .filter((point) => Number.isFinite(point.value))
    .sort((left, right) => left.occurredAt - right.occurredAt);
}

/**
 * Heart rate over time, from standalone readings and from the pulse recorded
 * alongside a blood pressure reading — both are the same measurement.
 */
function buildHeartRateSeries(entries: Entry[]): HeartRatePoint[] {
  return entries
    .map((entry) => {
      if (entry.type !== "heart-rate" && entry.type !== "blood-pressure") {
        return undefined;
      }
      const data = entry.data as Record<string, unknown>;
      const bpm = asNumber(entry.type === "heart-rate" ? data.bpm : data.pulse);
      if (bpm === undefined) {
        return undefined;
      }
      return {
        occurredAt: entry.occurredAt,
        label: formatChartLabel(entry.occurredAt),
        bpm,
      };
    })
    .filter((point): point is HeartRatePoint => point !== undefined)
    .sort((left, right) => left.occurredAt - right.occurredAt);
}

function buildCognitiveSeries(entries: Entry[]): CognitiveSeries {
  const cognitiveEntries = entries
    .filter((entry) => entry.type === "cognitive-test")
    .map(toCognitiveSnapshot)
    .filter((entry): entry is CognitiveSnapshot => Boolean(entry))
    .sort((left, right) => left.occurredAt - right.occurredAt);

  const reactionTime: ReactionTimePoint[] = cognitiveEntries
    .filter((entry) => entry.testType === "reaction_time")
    .map((entry, index) => ({
      occurredAt: entry.occurredAt,
      label: formatChartLabel(entry.occurredAt),
      medianRtMs: asNumber(entry.data.medianRtMs) ?? Number.NaN,
      cv: asNumber(entry.data.cv) ?? Number.NaN,
      sessionIndex: index,
    }))
    .filter((point) => Number.isFinite(point.medianRtMs) && Number.isFinite(point.cv));

  const nBack: NBackPoint[] = cognitiveEntries
    .filter((entry) => entry.testType === "n_back")
    .map((entry, index) => ({
      occurredAt: entry.occurredAt,
      label: formatChartLabel(entry.occurredAt),
      dPrime: asNumber(entry.data.dPrime) ?? Number.NaN,
      accuracyPct: (asNumber(entry.data.accuracy) ?? Number.NaN) * 100,
      sessionIndex: index,
    }))
    .filter((point) => Number.isFinite(point.dPrime));

  const trailEntries = cognitiveEntries.filter((entry) => entry.testType === "trail_making");
  const trailMaking: TrailMakingPoint[] = trailEntries
    .map((entry, index) => {
      const part = asString(entry.data.part);
      const seconds = (asNumber(entry.data.completionTimeMs) ?? Number.NaN) / 1000;
      return {
        occurredAt: entry.occurredAt,
        label: formatChartLabel(entry.occurredAt),
        partASeconds: part === "A" && Number.isFinite(seconds) ? seconds : null,
        partBSeconds: part === "B" && Number.isFinite(seconds) ? seconds : null,
        sessionIndex: index,
      };
    })
    .filter((point) => point.partASeconds !== null || point.partBSeconds !== null);

  const trailRatio = buildTrailRatioSeries(trailEntries);

  const digitSpanEntries = cognitiveEntries.filter((entry) => entry.testType === "digit_span");
  const digitSpan: DigitSpanPoint[] = digitSpanEntries
    .map((entry, index) => {
      const mode = asString(entry.data.mode);
      const maxSpan = asNumber(entry.data.maxSpan);
      return {
        occurredAt: entry.occurredAt,
        label: formatChartLabel(entry.occurredAt),
        forwardSpan: mode === "forward" && typeof maxSpan === "number" ? maxSpan : null,
        backwardSpan: mode === "backward" && typeof maxSpan === "number" ? maxSpan : null,
        sessionIndex: index,
      };
    })
    .filter((point) => point.forwardSpan !== null || point.backwardSpan !== null);

  return {
    reactionTime,
    nBack,
    trailMaking,
    trailRatio,
    digitSpan,
  };
}

function buildTrailRatioSeries(trailEntries: CognitiveSnapshot[]): TrailRatioPoint[] {
  const partAEntries = trailEntries
    .filter((entry) => asString(entry.data.part) === "A")
    .map((entry) => ({
      occurredAt: entry.occurredAt,
      seconds: (asNumber(entry.data.completionTimeMs) ?? Number.NaN) / 1000,
      used: false,
    }))
    .filter((entry) => Number.isFinite(entry.seconds));

  const partBEntries = trailEntries
    .filter((entry) => asString(entry.data.part) === "B")
    .map((entry) => ({
      occurredAt: entry.occurredAt,
      seconds: (asNumber(entry.data.completionTimeMs) ?? Number.NaN) / 1000,
    }))
    .filter((entry) => Number.isFinite(entry.seconds));

  const sixHoursMs = 6 * 60 * 60 * 1000;
  const ratioSeries: TrailRatioPoint[] = [];

  for (const partB of partBEntries) {
    let matchIndex = -1;
    for (let index = partAEntries.length - 1; index >= 0; index--) {
      const partA = partAEntries[index];
      if (!partA || partA.used) {
        continue;
      }
      if (partA.occurredAt > partB.occurredAt) {
        continue;
      }
      if (partB.occurredAt - partA.occurredAt > sixHoursMs) {
        continue;
      }
      matchIndex = index;
      break;
    }
    if (matchIndex === -1) {
      continue;
    }
    const match = partAEntries[matchIndex];
    if (!match || match.seconds <= 0) {
      continue;
    }
    match.used = true;
    ratioSeries.push({
      occurredAt: partB.occurredAt,
      label: formatChartLabel(partB.occurredAt),
      ratio: partB.seconds / match.seconds,
      sessionIndex: ratioSeries.length,
    });
  }

  return ratioSeries;
}

function toCognitiveSnapshot(entry: Entry): CognitiveSnapshot | undefined {
  if (entry.type !== "cognitive-test" || !entry.data || typeof entry.data !== "object") {
    return undefined;
  }
  const data = entry.data as Record<string, unknown>;
  const testType = asString(data.testType);
  if (
    testType !== "reaction_time" &&
    testType !== "n_back" &&
    testType !== "trail_making" &&
    testType !== "digit_span"
  ) {
    return undefined;
  }
  return {
    testType,
    occurredAt: entry.occurredAt,
    data,
  };
}

function buildMetricStats(
  metricType: TrendsMetricType,
  cognitiveType: CognitiveTrendType,
  bpData: BloodPressurePoint[],
  weightData: WeightPoint[],
  heartRateData: HeartRatePoint[],
  cognitiveData: CognitiveSeries,
): SummaryStat[] {
  if (metricType === "blood-pressure") {
    const systolicValues = bpData.map((point) => point.systolic);
    const diastolicValues = bpData.map((point) => point.diastolic);
    return [
      {
        label: "Average",
        value:
          bpData.length > 0
            ? `${Math.round(avg(systolicValues))}/${Math.round(avg(diastolicValues))} mmHg`
            : "—",
      },
      {
        label: "Min",
        value:
          bpData.length > 0
            ? `${Math.round(min(systolicValues))}/${Math.round(min(diastolicValues))} mmHg`
            : "—",
      },
      {
        label: "Max",
        value:
          bpData.length > 0
            ? `${Math.round(max(systolicValues))}/${Math.round(max(diastolicValues))} mmHg`
            : "—",
      },
      { label: "Entries", value: String(bpData.length) },
    ];
  }

  if (metricType === "heart-rate") {
    const values = heartRateData.map((point) => point.bpm);
    return [
      {
        label: "Average",
        value: values.length > 0 ? `${Math.round(avg(values))} bpm` : "—",
      },
      {
        label: "Lowest",
        value: values.length > 0 ? `${Math.round(min(values))} bpm` : "—",
      },
      {
        label: "Highest",
        value: values.length > 0 ? `${Math.round(max(values))} bpm` : "—",
      },
      { label: "Readings", value: String(values.length) },
    ];
  }

  if (metricType === "weight") {
    const values = weightData.map((point) => point.value);
    return [
      { label: "Average", value: values.length > 0 ? formatDecimal(avg(values)) : "—" },
      { label: "Min", value: values.length > 0 ? formatDecimal(min(values)) : "—" },
      { label: "Max", value: values.length > 0 ? formatDecimal(max(values)) : "—" },
      { label: "Entries", value: String(weightData.length) },
    ];
  }

  if (cognitiveType === "reaction_time") {
    const medianValues = cognitiveData.reactionTime.map((point) => point.medianRtMs);
    const cvValues = cognitiveData.reactionTime.map((point) => point.cv);
    return [
      {
        label: "Median RT (avg)",
        value: medianValues.length > 0 ? `${Math.round(avg(medianValues))} ms` : "—",
      },
      {
        label: "Median RT (best)",
        value: medianValues.length > 0 ? `${Math.round(min(medianValues))} ms` : "—",
      },
      {
        label: "Median RT (slowest)",
        value: medianValues.length > 0 ? `${Math.round(max(medianValues))} ms` : "—",
      },
      {
        label: "CV (avg)",
        value: cvValues.length > 0 ? formatDecimal(avg(cvValues)) : "—",
      },
      { label: "Sessions", value: String(cognitiveData.reactionTime.length) },
    ];
  }

  if (cognitiveType === "n_back") {
    const dPrimeValues = cognitiveData.nBack.map((point) => point.dPrime);
    const accuracyValues = cognitiveData.nBack.map((point) => point.accuracyPct);
    return [
      {
        label: "d' (avg)",
        value: dPrimeValues.length > 0 ? formatDecimal(avg(dPrimeValues)) : "—",
      },
      {
        label: "d' (best)",
        value: dPrimeValues.length > 0 ? formatDecimal(max(dPrimeValues)) : "—",
      },
      {
        label: "d' (lowest)",
        value: dPrimeValues.length > 0 ? formatDecimal(min(dPrimeValues)) : "—",
      },
      {
        label: "Accuracy (avg)",
        value: accuracyValues.length > 0 ? `${Math.round(avg(accuracyValues))}%` : "—",
      },
      { label: "Sessions", value: String(cognitiveData.nBack.length) },
    ];
  }

  if (cognitiveType === "trail_making") {
    const partAValues = cognitiveData.trailMaking
      .map((point) => point.partASeconds)
      .filter((value): value is number => typeof value === "number");
    const partBValues = cognitiveData.trailMaking
      .map((point) => point.partBSeconds)
      .filter((value): value is number => typeof value === "number");
    const ratioValues = cognitiveData.trailRatio.map((point) => point.ratio);

    return [
      {
        label: "Part A (avg)",
        value: partAValues.length > 0 ? `${formatDecimal(avg(partAValues))} s` : "—",
      },
      {
        label: "Part B (avg)",
        value: partBValues.length > 0 ? `${formatDecimal(avg(partBValues))} s` : "—",
      },
      {
        label: "B/A ratio (avg)",
        value: ratioValues.length > 0 ? formatDecimal(avg(ratioValues)) : "—",
      },
      {
        label: "Part entries",
        value: String(cognitiveData.trailMaking.length),
      },
      { label: "Ratio points", value: String(cognitiveData.trailRatio.length) },
    ];
  }

  const forwardValues = cognitiveData.digitSpan
    .map((point) => point.forwardSpan)
    .filter((value): value is number => typeof value === "number");
  const backwardValues = cognitiveData.digitSpan
    .map((point) => point.backwardSpan)
    .filter((value): value is number => typeof value === "number");
  return [
    {
      label: "Forward span (avg)",
      value: forwardValues.length > 0 ? formatDecimal(avg(forwardValues)) : "—",
    },
    {
      label: "Backward span (avg)",
      value: backwardValues.length > 0 ? formatDecimal(avg(backwardValues)) : "—",
    },
    {
      label: "Forward span (best)",
      value: forwardValues.length > 0 ? String(max(forwardValues)) : "—",
    },
    {
      label: "Backward span (best)",
      value: backwardValues.length > 0 ? String(max(backwardValues)) : "—",
    },
    { label: "Sessions", value: String(cognitiveData.digitSpan.length) },
  ];
}

function ReactionTimeTrendChart({ data }: { data: ReactionTimePoint[] }) {
  const baseline = baselineWindow(data);
  return (
    <div className={styles.customChartWrap} aria-label="Reaction time trend chart">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
          {baseline ? (
            <ReferenceArea
              x1={baseline.start}
              x2={baseline.end}
              fill="var(--color-warning-muted)"
              fillOpacity={0.4}
              ifOverflow="extendDomain"
            />
          ) : null}
          <XAxis
            type="number"
            dataKey="occurredAt"
            domain={["dataMin", "dataMax"]}
            scale="time"
            tick={axisTickStyle}
            tickFormatter={formatAxisDate}
            minTickGap={24}
          />
          <YAxis
            yAxisId="left"
            tick={axisTickStyle}
            width={44}
            tickFormatter={(value) => `${Math.round(value)}`}
          />
          <YAxis
            yAxisId="right"
            orientation="right"
            tick={axisTickStyle}
            width={44}
            tickFormatter={(value) => value.toFixed(2)}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            labelStyle={tooltipLabelStyle}
            labelFormatter={(value) => formatTooltipTime(value)}
          />
          <Legend />
          <Line
            yAxisId="left"
            type="monotone"
            dataKey="medianRtMs"
            name="Median RT (ms)"
            stroke="var(--color-accent)"
            strokeWidth={2}
            dot={false}
          />
          <Line
            yAxisId="right"
            type="monotone"
            dataKey="cv"
            name="CV"
            stroke="var(--color-text-secondary)"
            strokeWidth={2}
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function NBackTrendChart({ data }: { data: NBackPoint[] }) {
  const baseline = baselineWindow(data);
  return (
    <div className={styles.customChartWrap} aria-label="N-Back trend chart">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
          {baseline ? (
            <ReferenceArea
              x1={baseline.start}
              x2={baseline.end}
              fill="var(--color-warning-muted)"
              fillOpacity={0.4}
              ifOverflow="extendDomain"
            />
          ) : null}
          <XAxis
            type="number"
            dataKey="occurredAt"
            domain={["dataMin", "dataMax"]}
            scale="time"
            tick={axisTickStyle}
            tickFormatter={formatAxisDate}
            minTickGap={24}
          />
          <YAxis tick={axisTickStyle} width={44} />
          <Tooltip
            contentStyle={tooltipStyle}
            labelStyle={tooltipLabelStyle}
            labelFormatter={(value) => formatTooltipTime(value)}
          />
          <Legend />
          <Line
            type="monotone"
            dataKey="dPrime"
            name="d-prime"
            stroke="var(--color-accent)"
            strokeWidth={2}
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function TrailMakingTrendCharts({
  partData,
  ratioData,
}: {
  partData: TrailMakingPoint[];
  ratioData: TrailRatioPoint[];
}) {
  const baselineParts = baselineWindow(partData);
  const baselineRatio = baselineWindow(ratioData);
  return (
    <div className={styles.chartStack}>
      <div className={styles.customChartWrap} aria-label="Trail Making part trend chart">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={partData}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
            {baselineParts ? (
              <ReferenceArea
                x1={baselineParts.start}
                x2={baselineParts.end}
                fill="var(--color-warning-muted)"
                fillOpacity={0.4}
                ifOverflow="extendDomain"
              />
            ) : null}
            <XAxis
              type="number"
              dataKey="occurredAt"
              domain={["dataMin", "dataMax"]}
              scale="time"
              tick={axisTickStyle}
              tickFormatter={formatAxisDate}
              minTickGap={24}
            />
            <YAxis tick={axisTickStyle} width={44} />
            <Tooltip
              contentStyle={tooltipStyle}
              labelStyle={tooltipLabelStyle}
              labelFormatter={(value) => formatTooltipTime(value)}
            />
            <Legend />
            <Line
              type="monotone"
              dataKey="partASeconds"
              name="Part A (s)"
              stroke="var(--color-accent)"
              strokeWidth={2}
              dot={false}
              connectNulls
            />
            <Line
              type="monotone"
              dataKey="partBSeconds"
              name="Part B (s)"
              stroke="var(--color-text-secondary)"
              strokeWidth={2}
              dot={false}
              connectNulls
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className={styles.customChartWrap} aria-label="Trail Making B/A ratio chart">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={ratioData}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
            {baselineRatio ? (
              <ReferenceArea
                x1={baselineRatio.start}
                x2={baselineRatio.end}
                fill="var(--color-warning-muted)"
                fillOpacity={0.4}
                ifOverflow="extendDomain"
              />
            ) : null}
            <XAxis
              type="number"
              dataKey="occurredAt"
              domain={["dataMin", "dataMax"]}
              scale="time"
              tick={axisTickStyle}
              tickFormatter={formatAxisDate}
              minTickGap={24}
            />
            <YAxis tick={axisTickStyle} width={44} />
            <Tooltip
              contentStyle={tooltipStyle}
              labelStyle={tooltipLabelStyle}
              labelFormatter={(value) => formatTooltipTime(value)}
            />
            <Legend />
            <Line
              type="monotone"
              dataKey="ratio"
              name="B/A ratio"
              stroke="var(--color-accent)"
              strokeWidth={2}
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function DigitSpanTrendChart({ data }: { data: DigitSpanPoint[] }) {
  const baseline = baselineWindow(data);
  return (
    <div className={styles.customChartWrap} aria-label="Digit span trend chart">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
          {baseline ? (
            <ReferenceArea
              x1={baseline.start}
              x2={baseline.end}
              fill="var(--color-warning-muted)"
              fillOpacity={0.4}
              ifOverflow="extendDomain"
            />
          ) : null}
          <XAxis
            type="number"
            dataKey="occurredAt"
            domain={["dataMin", "dataMax"]}
            scale="time"
            tick={axisTickStyle}
            tickFormatter={formatAxisDate}
            minTickGap={24}
          />
          <YAxis tick={axisTickStyle} width={44} />
          <Tooltip
            contentStyle={tooltipStyle}
            labelStyle={tooltipLabelStyle}
            labelFormatter={(value) => formatTooltipTime(value)}
          />
          <Legend />
          <Line
            type="monotone"
            dataKey="forwardSpan"
            name="Forward max span"
            stroke="var(--color-accent)"
            strokeWidth={2}
            dot={false}
            connectNulls
          />
          <Line
            type="monotone"
            dataKey="backwardSpan"
            name="Backward max span"
            stroke="var(--color-text-secondary)"
            strokeWidth={2}
            dot={false}
            connectNulls
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function baselineWindow<TPoint extends { occurredAt: number }>(
  points: TPoint[],
): { start: number; end: number } | undefined {
  if (points.length === 0) {
    return undefined;
  }
  const baselineEndIndex = Math.min(4, points.length - 1);
  const start = points[0]?.occurredAt;
  const end = points[baselineEndIndex]?.occurredAt;
  if (typeof start !== "number" || typeof end !== "number") {
    return undefined;
  }
  return { start, end };
}

function asNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string") {
    const parsed = Number.parseFloat(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return undefined;
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function asWeightUnit(value: unknown): "kg" | "lbs" | undefined {
  return value === "kg" || value === "lbs" ? value : undefined;
}

function avg(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  const total = values.reduce((sum, value) => sum + value, 0);
  return total / values.length;
}

function min(values: number[]): number {
  return Math.min(...values);
}

function max(values: number[]): number {
  return Math.max(...values);
}

function formatDecimal(value: number): string {
  return value.toFixed(1);
}

function formatChartLabel(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function formatAxisDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function formatTooltipTime(timestamp: number): string {
  return new Date(timestamp).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

const axisTickStyle = {
  fill: "var(--color-text-muted)",
  fontSize: "var(--font-size-xs)",
};

const tooltipStyle = {
  backgroundColor: "var(--color-bg-elevated)",
  border: "1px solid var(--color-border)",
  borderRadius: "var(--radius-sm)",
  color: "var(--color-text-primary)",
};

const tooltipLabelStyle = {
  color: "var(--color-text-secondary)",
  fontSize: "var(--font-size-xs)",
  lineHeight: "var(--line-height-tight)",
};
