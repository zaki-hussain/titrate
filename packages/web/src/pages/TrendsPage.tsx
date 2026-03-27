import { useMemo, useState } from "react";
import { Card } from "@/components/Card/Card";
import { Select } from "@/components/Select/Select";
import {
  BloodPressureTrendChart,
  MedicationAdherenceChart,
  WeightTrendChart,
} from "@/components/Chart/Chart";
import { useEntries } from "@/db/hooks";
import type { Entry } from "@/types/metrics";
import styles from "@/pages/TrendsPage.module.css";

type TrendsMetricType = "blood-pressure" | "weight";
type RangeOption = "7d" | "30d" | "90d" | "all";

const METRIC_OPTIONS = [
  { value: "blood-pressure", label: "Blood Pressure" },
  { value: "weight", label: "Weight" },
];

const RANGE_OPTIONS = [
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
  { value: "all", label: "All" },
];

export function TrendsPage() {
  const entries = useEntries();
  const [metricType, setMetricType] = useState<TrendsMetricType>("blood-pressure");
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

  const bpData = useMemo(() => buildBloodPressureSeries(inRangeEntries), [inRangeEntries]);
  const weightData = useMemo(() => buildWeightSeries(inRangeEntries), [inRangeEntries]);
  const medicationData = useMemo(
    () => buildMedicationSeries(inRangeEntries, from, now),
    [inRangeEntries, from, now],
  );

  const metricStats = useMemo(
    () => buildMetricStats(metricType, bpData, weightData),
    [bpData, metricType, weightData],
  );
  const medicationStats = useMemo(
    () => buildMedicationStats(medicationData),
    [medicationData],
  );
  const hasSelectedMetricData =
    metricType === "blood-pressure" ? bpData.length > 0 : weightData.length > 0;

  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <h2 className={styles.title}>Trends</h2>
        <p className={styles.subtitle}>Review your health metrics over time.</p>
      </header>

      <div className={styles.controls}>
        <Select
          label="Metric"
          value={metricType}
          onChange={(value) => setMetricType(asMetricType(value))}
          options={METRIC_OPTIONS}
        />
        <Select
          label="Range"
          value={range}
          onChange={(value) => setRange(asRangeOption(value))}
          options={RANGE_OPTIONS}
        />
      </div>

      {hasSelectedMetricData ? (
        <Card className={styles.chartCard}>
          {metricType === "blood-pressure" ? (
            <BloodPressureTrendChart data={bpData} />
          ) : (
            <WeightTrendChart data={weightData} />
          )}
        </Card>
      ) : (
        <Card className={styles.emptyCard}>
          <h3 className={styles.emptyTitle}>No data in this range</h3>
          <p className={styles.emptyText}>
            Log entries for the selected metric to see a trend chart.
          </p>
        </Card>
      )}

      <Card className={styles.statsCard}>
        <h3 className={styles.statsTitle}>Summary</h3>
        <dl className={styles.statsGrid}>
          {metricStats.map((stat) => (
            <div key={stat.label} className={styles.statRow}>
              <dt className={styles.statLabel}>{stat.label}</dt>
              <dd className={styles.statValue}>{stat.value}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card className={styles.chartCard}>
        <h3 className={styles.statsTitle}>Medication adherence</h3>
        {medicationData.length > 0 ? (
          <MedicationAdherenceChart data={medicationData} />
        ) : (
          <p className={styles.emptyText}>No medication entries in this range.</p>
        )}
        <dl className={styles.statsGrid}>
          {medicationStats.map((stat) => (
            <div key={stat.label} className={styles.statRow}>
              <dt className={styles.statLabel}>{stat.label}</dt>
              <dd className={styles.statValue}>{stat.value}</dd>
            </div>
          ))}
        </dl>
      </Card>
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

interface MedicationPoint {
  occurredAt: number;
  label: string;
  count: number;
}

interface StatRow {
  label: string;
  value: string;
}

function asMetricType(value: string): TrendsMetricType {
  if (value === "weight" || value === "blood-pressure") {
    return value;
  }
  return "blood-pressure";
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

function buildWeightSeries(entries: Entry[]): WeightPoint[] {
  return entries
    .filter((entry) => entry.type === "weight")
    .map((entry) => ({
      occurredAt: entry.occurredAt,
      label: formatChartLabel(entry.occurredAt),
      value: asNumber((entry.data as Record<string, unknown>).value) ?? Number.NaN,
    }))
    .filter((point) => Number.isFinite(point.value))
    .sort((left, right) => left.occurredAt - right.occurredAt);
}

function buildMedicationSeries(
  entries: Entry[],
  from: number | null,
  now: number,
): MedicationPoint[] {
  const medEntries = entries
    .filter((entry) => entry.type === "medication")
    .sort((left, right) => left.occurredAt - right.occurredAt);

  if (medEntries.length === 0) {
    return [];
  }

  const counts = new Map<string, number>();
  for (const entry of medEntries) {
    const key = dateKey(entry.occurredAt);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const firstDayStart = from !== null ? startOfDay(from) : startOfDay(medEntries[0].occurredAt);
  const lastDayStart = startOfDay(now);
  const series: MedicationPoint[] = [];
  const dayMillis = 24 * 60 * 60 * 1000;

  for (let day = firstDayStart; day <= lastDayStart; day += dayMillis) {
    const key = dateKey(day);
    series.push({
      occurredAt: day,
      label: formatDateOnlyLabel(day),
      count: counts.get(key) ?? 0,
    });
  }

  return series;
}

function buildMetricStats(
  metricType: TrendsMetricType,
  bpData: BloodPressurePoint[],
  weightData: WeightPoint[],
): StatRow[] {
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

  const values = weightData.map((point) => point.value);
  return [
    {
      label: "Average",
      value: values.length > 0 ? formatDecimal(avg(values)) : "—",
    },
    {
      label: "Min",
      value: values.length > 0 ? formatDecimal(min(values)) : "—",
    },
    {
      label: "Max",
      value: values.length > 0 ? formatDecimal(max(values)) : "—",
    },
    { label: "Entries", value: String(weightData.length) },
  ];
}

function buildMedicationStats(medicationData: MedicationPoint[]): StatRow[] {
  const counts = medicationData.map((point) => point.count);
  const total = counts.reduce((sum, count) => sum + count, 0);
  return [
    {
      label: "Average / day",
      value: counts.length > 0 ? formatDecimal(avg(counts)) : "—",
    },
    {
      label: "Min / day",
      value: counts.length > 0 ? String(min(counts)) : "—",
    },
    {
      label: "Max / day",
      value: counts.length > 0 ? String(max(counts)) : "—",
    },
    { label: "Total entries", value: String(total) },
  ];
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

function formatDateOnlyLabel(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function dateKey(timestamp: number): string {
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function startOfDay(timestamp: number): number {
  const date = new Date(timestamp);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}
