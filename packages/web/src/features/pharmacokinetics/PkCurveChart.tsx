import { useMemo, type ReactNode } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  computeConcentrationCurve,
  computeSingleDosePeak,
  computeTotalConcentration,
  type DoseEvent,
} from "@/features/pharmacokinetics/pkEngine";
import type { Drug } from "@/types/metrics";
import styles from "./PkCurveChart.module.css";

const HOUR_MS = 60 * 60 * 1000;
const CURVE_RESOLUTION_MS = 2 * 60 * 1000;
/** How far past the last dose to draw, so the tail-off is visible. */
const TAIL_HOURS = 10;
/** Minimum window, so a single morning dose does not fill the whole width. */
const MIN_WINDOW_HOURS = 14;
/**
 * Furthest back the window reaches. Without a cap, a dose logged yesterday
 * stretches the axis across two days and squeezes today into half the width.
 */
const MAX_LOOKBACK_HOURS = 18;

export interface PkDoseMarker extends DoseEvent {
  id: string;
  label: string;
}

interface PkCurveChartProps {
  drug: Drug;
  doses: PkDoseMarker[];
  /**
   * Dose size that reads as 1.0 on the vertical axis — normally the current
   * regimen's dose, so days above or below the usual dose look different.
   */
  referenceDoseMg?: number;
  height?: number;
  /**
   * Shown instead of the chart when nothing taken is still in the system —
   * drawing an empty 180px plot of a flat zero would say less than a sentence.
   */
  fallback?: ReactNode;
}

interface CurvePoint {
  time: number;
  level: number;
}

export function PkCurveChart({
  drug,
  doses,
  referenceDoseMg,
  height = 200,
  fallback = null,
}: PkCurveChartProps) {
  const now = Date.now();

  // A dose timed for later today has not been absorbed yet, so it must not
  // appear in the curve — otherwise logging ahead inflates the whole day.
  const sortedDoses = useMemo(
    () =>
      doses
        .filter((dose) => dose.time <= now)
        .sort((left, right) => left.time - right.time),
    // `now` is read once per render by design: the curve redraws on the
    // parent's clock tick, not on every millisecond.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [doses],
  );
  const firstDose = sortedDoses[0]?.time ?? now;
  const lastDose = sortedDoses[sortedDoses.length - 1]?.time ?? now;

  const startTime = Math.max(
    Math.min(firstDose - HOUR_MS, now - HOUR_MS),
    now - MAX_LOOKBACK_HOURS * HOUR_MS,
  );
  // Always reach past the present, so the "now" marker has somewhere to sit:
  // without it the chart can show only yesterday and leave out where you are.
  const endTime = Math.max(
    lastDose + TAIL_HOURS * HOUR_MS,
    now + HOUR_MS,
    startTime + MIN_WINDOW_HOURS * HOUR_MS,
  );

  const referencePeak = useMemo(() => {
    const doseMg =
      referenceDoseMg ??
      sortedDoses[sortedDoses.length - 1]?.doseMg ??
      drug.availableDoses[Math.floor(drug.availableDoses.length / 2)] ??
      0;
    return computeSingleDosePeak(drug, doseMg);
  }, [drug, referenceDoseMg, sortedDoses]);

  const curve = useMemo<CurvePoint[]>(() => {
    const points = computeConcentrationCurve(
      sortedDoses,
      drug,
      startTime,
      endTime,
      CURVE_RESOLUTION_MS,
    );
    return points.map((point) => ({
      time: point.time,
      level: referencePeak > 0 ? point.concentration / referencePeak : 0,
    }));
  }, [drug, endTime, referencePeak, sortedDoses, startTime]);

  const peakLevel = useMemo(
    () => curve.reduce((max, point) => Math.max(max, point.level), 0),
    [curve],
  );
  const axisMax = Math.max(1.1, Math.ceil(peakLevel * 10) / 10 + 0.1);

  // Below this the curve is visually indistinguishable from the axis.
  if (peakLevel < 0.02) {
    return <>{fallback}</>;
  }

  const nowLevel =
    referencePeak > 0
      ? computeTotalConcentration(now, sortedDoses, drug) / referencePeak
      : 0;
  const showNow = now >= startTime && now <= endTime;

  return (
    <div className={styles.chart} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={curve} margin={{ top: 8, right: 10, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="pk-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-accent)" stopOpacity={0.32} />
              <stop offset="100%" stopColor="var(--color-accent)" stopOpacity={0.02} />
            </linearGradient>
          </defs>

          <CartesianGrid
            stroke="var(--color-border-subtle)"
            vertical={false}
          />
          <XAxis
            type="number"
            dataKey="time"
            domain={[startTime, endTime]}
            scale="time"
            tick={AXIS_TICK}
            tickFormatter={formatHour}
            tickLine={false}
            axisLine={{ stroke: "var(--color-border)" }}
            minTickGap={44}
          />
          <YAxis
            type="number"
            domain={[0, axisMax]}
            tick={AXIS_TICK}
            tickFormatter={(value: number) => value.toFixed(1)}
            tickLine={false}
            axisLine={false}
            width={44}
          />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            labelStyle={TOOLTIP_LABEL_STYLE}
            itemStyle={{ color: "var(--color-text-primary)" }}
            labelFormatter={(value: number) => formatDateTime(value)}
            formatter={(value: number) => [value.toFixed(2), "Level"]}
          />

          {/* The usual single-dose peak, so today reads against a known mark. */}
          <ReferenceLine
            y={1}
            stroke="var(--color-border-strong)"
            strokeDasharray="4 4"
          />

          <Area
            type="monotone"
            dataKey="level"
            stroke="var(--color-accent)"
            strokeWidth={2}
            fill="url(#pk-fill)"
            isAnimationActive={false}
          />

          {sortedDoses.map((dose) => (
            <ReferenceLine
              key={dose.id}
              x={dose.time}
              stroke="var(--color-accent)"
              strokeOpacity={0.35}
              strokeWidth={1}
            />
          ))}

          {showNow ? (
            <>
              <ReferenceLine
                x={now}
                stroke="var(--color-text-secondary)"
                strokeDasharray="3 3"
              />
              <ReferenceDot
                x={now}
                y={nowLevel}
                r={4}
                fill="var(--color-accent)"
                stroke="var(--color-bg-secondary)"
                strokeWidth={2}
                isFront
              />
            </>
          ) : null}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

const AXIS_TICK = {
  fill: "var(--color-text-muted)",
  fontSize: 11,
};

const TOOLTIP_STYLE = {
  backgroundColor: "var(--color-bg-elevated)",
  border: "1px solid var(--color-border)",
  borderRadius: "var(--radius-md)",
  boxShadow: "var(--shadow-md)",
  fontSize: "0.8125rem",
  padding: "6px 10px",
};

const TOOLTIP_LABEL_STYLE = {
  color: "var(--color-text-muted)",
  fontSize: "0.75rem",
  marginBottom: 2,
};

function formatHour(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatDateTime(timestamp: number): string {
  return new Date(timestamp).toLocaleString(undefined, {
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}
