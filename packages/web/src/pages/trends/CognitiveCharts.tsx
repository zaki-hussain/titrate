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
  baselineWindow,
  formatAxisDate,
  formatTooltipTime,
  type DigitSpanPoint,
  type NBackPoint,
  type ReactionTimePoint,
  type TrailMakingPoint,
  type TrailRatioPoint,
} from "@/pages/trends/series";
import {
  axisTickStyle,
  tooltipLabelStyle,
  tooltipStyle,
} from "@/components/charts/chartStyles";
import styles from "@/pages/TrendsPage.module.css";

export function ReactionTimeTrendChart({ data }: { data: ReactionTimePoint[] }) {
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

export function NBackTrendChart({ data }: { data: NBackPoint[] }) {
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

export function TrailMakingTrendCharts({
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
      <div className={styles.customChartWrap} aria-label="Trail making part trend chart">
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
      <div className={styles.customChartWrap} aria-label="Trail making B/A ratio chart">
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

export function DigitSpanTrendChart({ data }: { data: DigitSpanPoint[] }) {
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
