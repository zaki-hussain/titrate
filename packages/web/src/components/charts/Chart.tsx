import { useMemo } from "react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import styles from "./Chart.module.css";

interface WeightTrendPoint {
  occurredAt: number;
  label: string;
  value: number;
}

interface BloodPressureTrendPoint {
  occurredAt: number;
  label: string;
  systolic: number;
  diastolic: number;
  baseline: number;
  band: number;
}

interface MedicationAdherencePoint {
  occurredAt: number;
  label: string;
  count: number;
}

interface WeightTrendChartProps {
  data: WeightTrendPoint[];
}

interface BloodPressureTrendChartProps {
  data: BloodPressureTrendPoint[];
}

interface MedicationAdherenceChartProps {
  data: MedicationAdherencePoint[];
}

export interface HeartRateTrendPoint {
  label: string;
  bpm: number;
}

interface HeartRateTrendChartProps {
  data: HeartRateTrendPoint[];
}

/**
 * The axis plots one tick per entry, so two readings on the same day print
 * that day twice. Show a label only the first time it appears.
 */
function useUniqueTicks(data: { label: string }[]): string[] {
  return useMemo(() => {
    const seen = new Set<string>();
    const ticks: string[] = [];
    for (const point of data) {
      if (!seen.has(point.label)) {
        seen.add(point.label);
        ticks.push(point.label);
      }
    }
    return ticks;
  }, [data]);
}

export function HeartRateTrendChart({ data }: HeartRateTrendChartProps) {
  const activeDotRadius = getCssNumber("--space-1");

  const ticks = useUniqueTicks(data);

  return (
    <div className={styles.container} aria-label="Heart rate trend chart">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
          <XAxis dataKey="label" tick={axisTickStyle} ticks={ticks} />
          <YAxis tick={axisTickStyle} width={44} domain={["dataMin - 5", "dataMax + 5"]} />
          <Tooltip contentStyle={tooltipStyle} labelStyle={tooltipLabelStyle} />
          <Line
            type="monotone"
            dataKey="bpm"
            name="bpm"
            stroke="var(--color-danger)"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: activeDotRadius, fill: "var(--color-danger)" }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function WeightTrendChart({ data }: WeightTrendChartProps) {
  const activeDotRadius = getCssNumber("--space-1");

  const ticks = useUniqueTicks(data);

  return (
    <div className={styles.container} aria-label="Weight trend chart">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
          <XAxis dataKey="label" tick={axisTickStyle} ticks={ticks} />
          <YAxis tick={axisTickStyle} width={44} />
          <Tooltip contentStyle={tooltipStyle} labelStyle={tooltipLabelStyle} />
          <Line
            type="monotone"
            dataKey="value"
            stroke="var(--color-accent)"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: activeDotRadius, fill: "var(--color-accent)" }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BloodPressureTrendChart({ data }: BloodPressureTrendChartProps) {
  const activeDotRadius = getCssNumber("--space-1");

  const ticks = useUniqueTicks(data);

  return (
    <div className={styles.container} aria-label="Blood pressure trend chart">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
          <XAxis dataKey="label" tick={axisTickStyle} ticks={ticks} />
          <YAxis tick={axisTickStyle} width={44} />
          <Tooltip contentStyle={tooltipStyle} labelStyle={tooltipLabelStyle} />
          <Area
            type="monotone"
            dataKey="baseline"
            stackId="bp-band"
            stroke="none"
            fill="transparent"
          />
          <Area
            type="monotone"
            dataKey="band"
            stackId="bp-band"
            stroke="none"
            fill="var(--color-accent-muted)"
          />
          <Line
            type="monotone"
            dataKey="systolic"
            stroke="var(--color-accent)"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: activeDotRadius, fill: "var(--color-accent)" }}
          />
          <Line
            type="monotone"
            dataKey="diastolic"
            stroke="var(--color-text-secondary)"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: activeDotRadius, fill: "var(--color-text-secondary)" }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MedicationAdherenceChart({ data }: MedicationAdherenceChartProps) {
  const barRadius = getCssNumber("--radius-sm");

  return (
    <div className={styles.container} aria-label="Medication adherence chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
          <XAxis dataKey="label" tick={axisTickStyle} />
          <YAxis tick={axisTickStyle} width={44} />
          <Tooltip contentStyle={tooltipStyle} labelStyle={tooltipLabelStyle} />
          <Bar
            dataKey="count"
            fill="var(--color-accent)"
            radius={[barRadius, barRadius, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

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

const axisTickStyle = {
  fill: "var(--color-text-muted)",
  fontSize: "var(--font-size-xs)",
};

function getCssNumber(variableName: string): number {
  if (typeof window === "undefined") {
    return 0;
  }

  const rawValue = window
    .getComputedStyle(document.documentElement)
    .getPropertyValue(variableName)
    .trim();
  const parsed = Number.parseFloat(rawValue);

  return Number.isFinite(parsed) ? parsed : 0;
}
