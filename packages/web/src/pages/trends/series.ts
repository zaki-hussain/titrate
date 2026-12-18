import {
  getDisplayWeightValue,
  type WeightUnitLike,
} from "@/features/settings/measurement";
import type { Entry } from "@/types/metrics";

export type TrendsMetricType =
  | "blood-pressure"
  | "heart-rate"
  | "weight"
  | "cognitive-tests";
export type CognitiveTrendType = "reaction_time" | "n_back" | "trail_making" | "digit_span";
export type RangeOption = "7d" | "30d" | "90d" | "all";

export const METRIC_OPTIONS = [
  { value: "blood-pressure", label: "Blood pressure" },
  { value: "heart-rate", label: "Heart rate" },
  { value: "weight", label: "Weight" },
  { value: "cognitive-tests", label: "Cognitive tests" },
];

export const COGNITIVE_TEST_OPTIONS = [
  { value: "reaction_time", label: "Reaction time" },
  { value: "n_back", label: "N-back" },
  { value: "trail_making", label: "Trail making" },
  { value: "digit_span", label: "Digit span" },
];

export const RANGE_OPTIONS = [
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
  { value: "all", label: "All" },
];

export interface BloodPressurePoint {
  occurredAt: number;
  label: string;
  systolic: number;
  diastolic: number;
  baseline: number;
  band: number;
}

export interface WeightPoint {
  occurredAt: number;
  label: string;
  value: number;
}

export interface HeartRatePoint {
  occurredAt: number;
  label: string;
  bpm: number;
}

export interface ReactionTimePoint {
  occurredAt: number;
  label: string;
  medianRtMs: number;
  cv: number;
  sessionIndex: number;
}

export interface NBackPoint {
  occurredAt: number;
  label: string;
  dPrime: number;
  accuracyPct: number;
  sessionIndex: number;
}

export interface TrailMakingPoint {
  occurredAt: number;
  label: string;
  partASeconds: number | null;
  partBSeconds: number | null;
  sessionIndex: number;
}

export interface TrailRatioPoint {
  occurredAt: number;
  label: string;
  ratio: number;
  sessionIndex: number;
}

export interface DigitSpanPoint {
  occurredAt: number;
  label: string;
  forwardSpan: number | null;
  backwardSpan: number | null;
  sessionIndex: number;
}

export interface CognitiveSeries {
  reactionTime: ReactionTimePoint[];
  nBack: NBackPoint[];
  trailMaking: TrailMakingPoint[];
  trailRatio: TrailRatioPoint[];
  digitSpan: DigitSpanPoint[];
}

export interface SummaryStat {
  label: string;
  value: string;
}

export interface CognitiveSnapshot {
  testType: CognitiveTrendType;
  occurredAt: number;
  data: Record<string, unknown>;
}

export function asMetricType(value: string): TrendsMetricType {
  if (value === "weight" || value === "blood-pressure" || value === "cognitive-tests") {
    return value;
  }
  return "blood-pressure";
}

export function asCognitiveType(value: string): CognitiveTrendType {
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

export function asRangeOption(value: string): RangeOption {
  if (value === "7d" || value === "30d" || value === "90d" || value === "all") {
    return value;
  }
  return "30d";
}

export function rangeStart(range: RangeOption, now: number): number | null {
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

export function buildBloodPressureSeries(entries: Entry[]): BloodPressurePoint[] {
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

export function buildWeightSeries(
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
export function buildHeartRateSeries(entries: Entry[]): HeartRatePoint[] {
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

export function buildCognitiveSeries(entries: Entry[]): CognitiveSeries {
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

export function buildTrailRatioSeries(trailEntries: CognitiveSnapshot[]): TrailRatioPoint[] {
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

export function toCognitiveSnapshot(entry: Entry): CognitiveSnapshot | undefined {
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

export function buildMetricStats(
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

export function baselineWindow<TPoint extends { occurredAt: number }>(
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

export function asNumber(value: unknown): number | undefined {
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

export function asString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export function asWeightUnit(value: unknown): "kg" | "lbs" | undefined {
  return value === "kg" || value === "lbs" ? value : undefined;
}

export function avg(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  const total = values.reduce((sum, value) => sum + value, 0);
  return total / values.length;
}

export function min(values: number[]): number {
  return Math.min(...values);
}

export function max(values: number[]): number {
  return Math.max(...values);
}

export function formatDecimal(value: number): string {
  return value.toFixed(1);
}

export function formatChartLabel(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export function formatAxisDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export function formatTooltipTime(timestamp: number): string {
  return new Date(timestamp).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

