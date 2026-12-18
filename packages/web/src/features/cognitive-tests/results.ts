import type { CognitiveTestData } from "@/types/metrics";
import { TEST_DEFINITIONS, parseTestType } from "./registry";

export interface ResultMetric {
  label: string;
  value: string;
  unit?: string;
}

export interface CognitiveResultSummary {
  /** e.g. "N-back · 2-back". */
  title: string;
  /** One line for dense lists, e.g. "d′ 2.1 · 85% accurate". */
  line: string;
  /** Headline figures, most important first. */
  metrics: ResultMetric[];
  /** The number plotted on trends, and whether lower is better. */
  trendValue?: number;
  lowerIsBetter: boolean;
}

/** Reads a stored result, which is an untyped record on the entry. */
export function parseCognitiveTestData(
  value: unknown,
): CognitiveTestData | undefined {
  if (!value || typeof value !== "object") {
    return undefined;
  }

  const data = value as Record<string, unknown>;
  if (typeof data.testType !== "string" || !parseTestType(data.testType)) {
    return undefined;
  }

  return data as unknown as CognitiveTestData;
}

/**
 * Turns a result into display text.
 *
 * Single place for this so a metric is named and rounded identically on the
 * dashboard, the tests page, history and trends.
 */
export function summariseCognitiveResult(
  value: unknown,
): CognitiveResultSummary | undefined {
  const data = parseCognitiveTestData(value);
  if (!data) {
    return undefined;
  }

  const definition = TEST_DEFINITIONS[data.testType];

  if (data.testType === "reaction_time") {
    const lapses = finiteOr(data.lapseCount, 0);
    const inverseRt = data.meanInverseRt;
    const metrics: ResultMetric[] = [
      { label: "Lapses", value: String(lapses) },
      {
        label: "Median RT",
        value: round(data.medianRtMs, 0),
        unit: "ms",
      },
      {
        label: "Variability",
        value: round(data.cv * 100, 0),
        unit: "%",
      },
    ];
    if (inverseRt !== undefined && Number.isFinite(inverseRt)) {
      metrics.push({ label: "Speed", value: round(inverseRt, 2), unit: "/s" });
    }

    return {
      title: `Reaction time · ${data.mode === "simple" ? "Simple" : "Choice"}`,
      line: `${round(data.medianRtMs, 0)} ms · ${lapses} ${
        lapses === 1 ? "lapse" : "lapses"
      }`,
      metrics,
      trendValue: Number.isFinite(data.medianRtMs) ? data.medianRtMs : undefined,
      lowerIsBetter: true,
    };
  }

  if (data.testType === "n_back") {
    const accuracyPercent = round(data.accuracy * 100, 0);
    return {
      title: `N-back · ${data.nLevel}-back`,
      line: `d′ ${round(data.dPrime, 2)} · ${accuracyPercent}% accurate`,
      metrics: [
        { label: "d′", value: round(data.dPrime, 2) },
        { label: "Accuracy", value: accuracyPercent, unit: "%" },
        { label: "Hits", value: `${data.hits}/${data.hits + data.misses}` },
        { label: "False alarms", value: String(data.falseAlarms) },
      ],
      trendValue: Number.isFinite(data.dPrime) ? data.dPrime : undefined,
      lowerIsBetter: false,
    };
  }

  if (data.testType === "digit_span") {
    return {
      title: `Digit span · ${data.mode === "forward" ? "Forward" : "Backward"}`,
      line: `Max span ${data.maxSpan} · ${data.totalCorrectTrials}/${data.totalTrials} correct`,
      metrics: [
        { label: "Max span", value: String(data.maxSpan) },
        {
          label: "Correct",
          value: `${data.totalCorrectTrials}/${data.totalTrials}`,
        },
      ],
      trendValue: Number.isFinite(data.maxSpan) ? data.maxSpan : undefined,
      lowerIsBetter: false,
    };
  }

  const seconds = data.completionTimeMs / 1000;
  return {
    title: `Trail making · Part ${data.part}`,
    line: `${round(seconds, 1)}s · ${data.errorCount} ${
      data.errorCount === 1 ? "error" : "errors"
    }`,
    metrics: [
      { label: "Time", value: round(seconds, 1), unit: "s" },
      { label: "Errors", value: String(data.errorCount) },
    ],
    trendValue: Number.isFinite(seconds) ? seconds : undefined,
    lowerIsBetter: definition.lowerIsBetter,
  };
}

function round(value: number, precision: number): string {
  if (!Number.isFinite(value)) {
    return "—";
  }
  return value.toFixed(precision);
}

function finiteOr(value: number | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}
