import { useMemo } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { computeConcentrationCurve, type DoseEvent } from "@/features/pharmacokinetics/pkEngine";
import type { Drug } from "@/types/metrics";
import styles from "@/features/pharmacokinetics/PkCurveChart.module.css";

const HOURS_24_MS = 24 * 60 * 60 * 1000;
const FUTURE_BUFFER_MS = 4 * 60 * 60 * 1000;
const CURVE_RESOLUTION_MS = 60 * 1000;

export interface PkDoseMarker extends DoseEvent {
  id: string;
  label: string;
  withFood: boolean;
}

interface PkCurveChartProps {
  drug: Drug;
  doses: PkDoseMarker[];
}

interface PkCurvePoint {
  time: number;
  normalised: number;
}

export function PkCurveChart({ drug, doses }: PkCurveChartProps) {
  const sortedDoses = useMemo(
    () => [...doses].sort((left, right) => left.time - right.time),
    [doses],
  );

  const now = Date.now();
  const firstDoseTime = sortedDoses[0]?.time ?? now;
  const lastDoseTime = sortedDoses[sortedDoses.length - 1]?.time ?? now;
  const chartStartTime = firstDoseTime;
  const chartEndTime = Math.max(lastDoseTime + HOURS_24_MS, now + FUTURE_BUFFER_MS);
  const showNowIndicator = now >= chartStartTime && now <= chartEndTime;

  const curve = useMemo<PkCurvePoint[]>(
    () =>
      computeConcentrationCurve(
        sortedDoses,
        drug,
        chartStartTime,
        chartEndTime,
        CURVE_RESOLUTION_MS,
      ).map((point) => ({
        time: point.time,
        normalised: point.normalised,
      })),
    [chartEndTime, chartStartTime, drug, sortedDoses],
  );

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h3 className={styles.title}>Predicted concentration</h3>
        <p className={styles.subtitle}>{drug.name} · relative level (0-1)</p>
      </div>
      <div className={styles.chart}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={curve} margin={CHART_MARGINS}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
            <XAxis
              type="number"
              dataKey="time"
              domain={[chartStartTime, chartEndTime]}
              scale="time"
              tick={axisTickStyle}
              tickFormatter={(value) => formatAxisTime(value)}
              minTickGap={32}
            />
            <YAxis
              type="number"
              domain={[0, 1]}
              tick={axisTickStyle}
              tickFormatter={(value) => value.toFixed(1)}
              width={32}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              labelStyle={tooltipLabelStyle}
              labelFormatter={(value) => formatTooltipTime(value)}
              formatter={(value: number) => [`${value.toFixed(2)}`, "Relative level"]}
            />
            <Area
              type="monotone"
              dataKey="normalised"
              stroke="var(--color-accent)"
              strokeWidth={2}
              fill="var(--color-accent-muted)"
              isAnimationActive={false}
            />
            {sortedDoses.map((dose) => (
              <ReferenceLine
                key={dose.id}
                x={dose.time}
                stroke="var(--color-border)"
                strokeDasharray="4 4"
                label={{
                  value: `${dose.label}${dose.withFood ? "  🍴" : ""}`,
                  fill: "var(--color-text-secondary)",
                  fontSize: "var(--font-size-xs)",
                  position: "insideTopLeft",
                }}
              />
            ))}
            {showNowIndicator ? (
              <ReferenceLine
                x={now}
                stroke="var(--color-text-muted)"
                strokeDasharray="2 2"
                label={{
                  value: "Now",
                  fill: "var(--color-text-muted)",
                  fontSize: "var(--font-size-xs)",
                  position: "insideTopRight",
                }}
              />
            ) : null}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

const CHART_MARGINS = { top: 8, right: 8, left: 0, bottom: 8 };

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

function formatAxisTime(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatTooltipTime(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
