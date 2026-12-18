import { useEffect, useMemo, useState } from "react";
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
import { DEFAULT_WEIGHT_UNIT, resolveDisplayWeightUnit } from "@/features/settings/measurement";
import {
  COGNITIVE_TEST_OPTIONS,
  METRIC_OPTIONS,
  RANGE_OPTIONS,
  asCognitiveType,
  asMetricType,
  asRangeOption,
  type CognitiveTrendType,
  type RangeOption,
  type TrendsMetricType,
  buildBloodPressureSeries,
  buildCognitiveSeries,
  buildHeartRateSeries,
  buildMetricStats,
  buildWeightSeries,
  rangeStart,
} from "@/pages/trends/series";
import {
  DigitSpanTrendChart,
  NBackTrendChart,
  ReactionTimeTrendChart,
  TrailMakingTrendCharts,
} from "@/pages/trends/CognitiveCharts";
import styles from "@/pages/TrendsPage.module.css";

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

      <div className={styles.controls}>
        <SegmentedControl
          label="Range"
          value={range}
          options={RANGE_OPTIONS}
          onChange={(value) => setRange(asRangeOption(value))}
        />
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
