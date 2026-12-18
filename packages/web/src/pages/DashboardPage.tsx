import { useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  Brain,
  HeartPulse,
  Ruler,
  Scale,
  StickyNote,
  UtensilsCrossed,
} from "lucide-react";
import {
  Card,
  CardHeader,
  PageHeader,
  ProgressBar,
  Stat,
  StatGrid,
} from "@/components/ui";
import { useEntries, useGlobalUnits, useSetting } from "@/db/hooks";
import { TodayMedicationCard } from "@/features/medications/TodayMedicationCard";
import { summariseCognitiveResult } from "@/features/cognitive-tests/results";
import {
  convertWeightValue,
  formatHeightForDisplay,
  formatNumber,
  formatWeightForDisplay,
  normalizeStoredHeightInches,
} from "@/features/settings/measurement";
import { useNow } from "@/hooks/useNow";
import type { Entry, HeightUnit, WeightUnit } from "@/types/metrics";
import { MEAL_TARGETS_KEY, type MealTargets } from "@/types/settings";
import {
  formatDayAndDate,
  formatRelative,
  isToday,
  startOfDay,
} from "@/utils/time";
import styles from "@/pages/DashboardPage.module.css";

const QUICK_ACTIONS = [
  { to: "/log?type=blood-pressure", label: "Blood pressure", Icon: HeartPulse },
  { to: "/log?type=heart-rate", label: "Heart rate", Icon: Activity },
  { to: "/log?type=meal", label: "Meal", Icon: UtensilsCrossed },
  { to: "/log?type=weight", label: "Weight", Icon: Scale },
  { to: "/log?type=height", label: "Height", Icon: Ruler },
  { to: "/log?type=note", label: "Note", Icon: StickyNote },
];

/** Macros shown on the dashboard; the rest stay on the meal entry itself. */
const MACRO_ROWS = [
  { key: "calories", label: "Calories", unit: "kcal", precision: 0 },
  { key: "protein", label: "Protein", unit: "g", precision: 0 },
  { key: "carbohydrates", label: "Carbs", unit: "g", precision: 0 },
  { key: "fat", label: "Fat", unit: "g", precision: 0 },
] as const;

export function DashboardPage() {
  const now = useNow(60_000);
  const units = useGlobalUnits();
  const mealTargets = useSetting<MealTargets>(MEAL_TARGETS_KEY)?.value ?? {};

  // Scoped reads rather than the whole table: the dashboard only needs the
  // latest of each vital plus today's meals.
  const bloodPressure = useEntries("blood-pressure");
  const heartRate = useEntries("heart-rate");
  const weight = useEntries("weight");
  const height = useEntries("height");
  const cognitive = useEntries("cognitive-test");
  const meals = useEntries("meal", startOfDay(now));

  const vitals = useMemo(
    () => ({
      bloodPressure: bloodPressure[0],
      heartRate: heartRate[0],
      weight: weight[0],
      height: height[0],
    }),
    [bloodPressure, heartRate, height, weight],
  );

  const bmi = useMemo(
    () => computeBmi(vitals.weight, vitals.height),
    [vitals.height, vitals.weight],
  );

  const todayMeals = useMemo(
    () => meals.filter((entry) => isToday(entry.occurredAt, now)),
    [meals, now],
  );
  const macros = useMemo(() => sumMacros(todayMeals), [todayMeals]);
  const latestTest = cognitive[0];

  return (
    <div className={styles.page}>
      <PageHeader title="Today" meta={formatDayAndDate(now)} />

      <TodayMedicationCard />

      <div className={styles.grid}>
        <Card>
          <CardHeader
            title="Vitals"
            action={
              <Link className={styles.cardLink} to="/trends">
                Trends
              </Link>
            }
          />
          <div className={styles.vitalsGrid}>
            <Vital
              label="Blood pressure"
              value={formatBloodPressure(vitals.bloodPressure)}
              meta={relativeOrDash(vitals.bloodPressure, now)}
            />
            <Vital
              label="Heart rate"
              value={formatBpm(vitals.heartRate)}
              meta={relativeOrDash(vitals.heartRate, now)}
            />
            <Vital
              label="Weight"
              value={formatWeight(vitals.weight, units.weightUnit)}
              meta={relativeOrDash(vitals.weight, now)}
            />
            <Vital
              label="BMI"
              value={bmi === undefined ? "—" : formatNumber(bmi, 1)}
              meta={
                bmi === undefined
                  ? ""
                  : formatHeight(vitals.height, units.heightUnit)
              }
            />
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Nutrition"
            meta={
              todayMeals.length === 0
                ? "Nothing logged today"
                : `${todayMeals.length} ${todayMeals.length === 1 ? "meal" : "meals"} today`
            }
            action={
              <Link className={styles.cardLink} to="/log?type=meal">
                Add
              </Link>
            }
          />
          <div className={styles.macros}>
            {MACRO_ROWS.map((macro) => {
              const total = macros[macro.key];
              const target = normaliseTarget(mealTargets[macro.key]);
              return (
                <div key={macro.key} className={styles.macro}>
                  <div className={styles.macroHead}>
                    <span className={styles.macroLabel}>{macro.label}</span>
                    <span className={styles.macroValue}>
                      {formatNumber(total, macro.precision)}
                      <span className={styles.macroUnit}> {macro.unit}</span>
                      {target !== undefined ? (
                        <span className={styles.macroTarget}>
                          of {formatNumber(target, macro.precision)}
                        </span>
                      ) : null}
                    </span>
                  </div>
                  {target !== undefined ? (
                    <ProgressBar
                      value={total / target}
                      size="sm"
                      label={`${macro.label} against target`}
                    />
                  ) : null}
                </div>
              );
            })}
          </div>
        </Card>

        <Card className={styles.wideCard}>
          <CardHeader
            title="Latest test"
            action={
              <Link className={styles.cardLink} to="/tests">
                Run a test
              </Link>
            }
          />
          {latestTest ? (
            <LatestTestSummary entry={latestTest} now={now} />
          ) : (
            <p className={styles.emptyLine}>No cognitive tests recorded yet.</p>
          )}
        </Card>
      </div>

      <section className={styles.quickSection} aria-labelledby="quick-log">
        <h3 id="quick-log" className={styles.quickTitle}>
          Log something else
        </h3>
        <div className={styles.quickGrid}>
          {QUICK_ACTIONS.map(({ to, label, Icon }) => (
            <Link key={to} to={to} className={styles.quickAction}>
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

function LatestTestSummary({ entry, now }: { entry: Entry; now: number }) {
  const summary = summariseCognitiveResult(entry.data);

  if (!summary) {
    return <p className={styles.emptyLine}>Result could not be read.</p>;
  }

  return (
    <>
      <StatGrid minWidth="6.5rem">
        {summary.metrics.slice(0, 3).map((metric) => (
          <Stat
            key={metric.label}
            label={metric.label}
            value={metric.value}
            unit={metric.unit}
          />
        ))}
      </StatGrid>
      <p className={styles.testMeta}>
        <Brain size={13} aria-hidden="true" />
        {summary.title}
        <span className={styles.entryWhen}>
          {formatRelative(entry.occurredAt, now)}
        </span>
      </p>
    </>
  );
}

/* ---- Formatting helpers --------------------------------------------- */

function relativeOrDash(entry: Entry | undefined, now: number): string {
  return entry ? formatRelative(entry.occurredAt, now) : "";
}

function formatBloodPressure(entry: Entry | undefined): string {
  const systolic = readNumber(entry, "systolic");
  const diastolic = readNumber(entry, "diastolic");
  if (systolic === undefined || diastolic === undefined) {
    return "—";
  }
  return `${Math.round(systolic)}/${Math.round(diastolic)}`;
}

function formatBpm(entry: Entry | undefined): string {
  const bpm = readNumber(entry, "bpm");
  return bpm === undefined ? "—" : `${Math.round(bpm)} bpm`;
}

function formatWeight(entry: Entry | undefined, displayUnit: WeightUnit): string {
  const value = readNumber(entry, "value");
  const unit = entry?.data.unit;
  if (value === undefined || (unit !== "kg" && unit !== "lbs")) {
    return "—";
  }
  return formatWeightForDisplay(value, unit, displayUnit);
}

function formatHeight(entry: Entry | undefined, displayUnit: HeightUnit): string {
  const value = readNumber(entry, "value");
  if (value === undefined) {
    return "—";
  }
  return formatHeightForDisplay(
    normalizeStoredHeightInches(value, entry?.data.unit),
    displayUnit,
  );
}

const METRES_PER_INCH = 0.0254;

function computeBmi(
  weightEntry: Entry | undefined,
  heightEntry: Entry | undefined,
): number | undefined {
  const weightValue = readNumber(weightEntry, "value");
  const heightValue = readNumber(heightEntry, "value");
  const weightUnit = weightEntry?.data.unit;

  if (
    weightValue === undefined ||
    heightValue === undefined ||
    (weightUnit !== "kg" && weightUnit !== "lbs")
  ) {
    return undefined;
  }

  const kilograms = convertWeightValue(weightValue, weightUnit, "kg");
  const metres =
    normalizeStoredHeightInches(heightValue, heightEntry?.data.unit) *
    METRES_PER_INCH;

  if (!Number.isFinite(kilograms) || !Number.isFinite(metres) || metres <= 0) {
    return undefined;
  }

  return kilograms / (metres * metres);
}

type MacroKey = (typeof MACRO_ROWS)[number]["key"];

function Vital({
  label,
  value,
  meta,
}: {
  label: string;
  value: string;
  meta?: string;
}) {
  return (
    <div className={styles.vital}>
      <span className={styles.vitalLabel}>{label}</span>
      <span className={styles.vitalValue}>{value}</span>
      {meta ? <span className={styles.vitalMeta}>{meta}</span> : null}
    </div>
  );
}

function sumMacros(entries: Entry[]): Record<MacroKey, number> {
  const totals: Record<MacroKey, number> = {
    calories: 0,
    protein: 0,
    carbohydrates: 0,
    fat: 0,
  };

  for (const entry of entries) {
    for (const macro of MACRO_ROWS) {
      totals[macro.key] += readNumber(entry, macro.key) ?? 0;
    }
  }

  return totals;
}

function normaliseTarget(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : undefined;
}

function readNumber(entry: Entry | undefined, field: string): number | undefined {
  const value = entry?.data?.[field];
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string") {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}
