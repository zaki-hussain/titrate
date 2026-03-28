import { Card } from "@/components/Card/Card";
import { useCustomDrugs, useEntries, useGlobalUnits, useSetting } from "@/db/hooks";
import { DRUG_LIBRARY } from "@/data/drug-library";
import {
  PkCurveChart,
  type PkDoseMarker,
} from "@/features/pharmacokinetics/PkCurveChart";
import {
  convertWeightValue,
  formatHeightForDisplay,
  formatNumber,
  formatWeightForDisplay,
  normalizeStoredHeightInches,
} from "@/features/settings/measurement";
import type { CognitiveTestData, Drug, Entry, HeightUnit, WeightUnit } from "@/types/metrics";
import { MEAL_TARGETS_KEY, type MealTargets } from "@/types/settings";
import styles from "@/pages/DashboardPage.module.css";

export function DashboardPage() {
  const entries = useEntries();
  const customDrugs = useCustomDrugs();
  const availableDrugs = [...DRUG_LIBRARY, ...customDrugs];
  const displayUnits = useGlobalUnits();
  const todayEntries = entries.filter((entry) => isToday(entry.occurredAt));
  const mealTargetsSetting = useSetting<MealTargets>(MEAL_TARGETS_KEY);
  const mealTargets = normalizeMealTargets(mealTargetsSetting?.value);
  const todayMeals = todayEntries.filter((entry) => entry.type === "meal");
  const heartSnapshot = buildHeartSnapshot(entries);
  const bodySnapshot = buildBodySnapshot(entries);
  const nutritionTotals = summarizeMeals(todayMeals);
  const cognitiveSnapshot = buildCognitiveSnapshot(entries);

  const latestDrugProfile = resolveLatestTodayDrugProfile(todayEntries, availableDrugs);
  const pkDoses = latestDrugProfile ? buildPkDoses(todayEntries, latestDrugProfile) : [];
  const shouldShowPkChart = Boolean(latestDrugProfile && pkDoses.length > 0);

  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <h2 className={styles.title}>Today</h2>
        <p className={styles.subtitle}>Today · {formatDateLabel(new Date())}</p>
      </header>

      {shouldShowPkChart && latestDrugProfile ? (
        <Card className={styles.pkCard}>
          <PkCurveChart drug={latestDrugProfile} doses={pkDoses} />
        </Card>
      ) : (
        <Card className={styles.pkCard}>
          <div className={styles.cardHeader}>
            <h3 className={styles.sectionTitle}>Predicted concentration</h3>
            <p className={styles.sectionSubtitle}>Log today&apos;s doses to view the curve</p>
          </div>
          <p className={styles.emptyText}>
            Add a medication entry for today to see the predicted concentration curve.
          </p>
        </Card>
      )}

      <div className={styles.snapshotGrid}>
        <Card className={styles.snapshotCard}>
          <div className={styles.cardHeader}>
            <h3 className={styles.sectionTitle}>Heart snapshot</h3>
            <p className={styles.sectionSubtitle}>Latest cardiovascular readings</p>
          </div>
          <dl className={styles.snapshotList}>
            <SnapshotRow
              label="Blood pressure"
              value={
                heartSnapshot.bloodPressure
                  ? formatBloodPressure(heartSnapshot.bloodPressure)
                  : "Not recorded"
              }
              meta={
                heartSnapshot.bloodPressure
                  ? formatDateTime(heartSnapshot.bloodPressure.occurredAt)
                  : undefined
              }
            />
            <SnapshotRow
              label="Heart rate"
              value={
                heartSnapshot.heartRate ? `${heartSnapshot.heartRate.bpm} bpm` : "Not recorded"
              }
              meta={
                heartSnapshot.heartRate
                  ? formatDateTime(heartSnapshot.heartRate.occurredAt)
                  : undefined
              }
            />
            <SnapshotRow
              label="Mean heart rate"
              value={
                heartSnapshot.meanHeartRate
                  ? `${formatNumber(heartSnapshot.meanHeartRate.bpm, 1)} bpm`
                  : "Not enough data"
              }
              meta={
                heartSnapshot.meanHeartRate
                  ? `${heartSnapshot.meanHeartRate.count} readings in the last hour`
                  : "Need 2+ readings in the last hour"
              }
            />
          </dl>
        </Card>
        <Card className={styles.snapshotCard}>
          <div className={styles.cardHeader}>
            <h3 className={styles.sectionTitle}>Body metrics</h3>
            <p className={styles.sectionSubtitle}>Latest measurements</p>
          </div>
          <dl className={styles.snapshotList}>
            <SnapshotRow
              label="Weight"
              value={
                bodySnapshot.weight
                  ? formatWeightForDisplay(
                      bodySnapshot.weight.value,
                      bodySnapshot.weight.unit,
                      displayUnits.weightUnit,
                    )
                  : "Not recorded"
              }
              meta={
                bodySnapshot.weight ? formatDateTime(bodySnapshot.weight.occurredAt) : undefined
              }
            />
            <SnapshotRow
              label="Height"
              value={
                bodySnapshot.height
                  ? formatHeightForDisplay(
                      normalizeStoredHeightInches(
                        bodySnapshot.height.value,
                        bodySnapshot.height.unit,
                      ),
                      displayUnits.heightUnit,
                    )
                  : "Not recorded"
              }
              meta={
                bodySnapshot.height ? formatDateTime(bodySnapshot.height.occurredAt) : undefined
              }
            />
            <SnapshotRow
              label="BMI"
              value={
                typeof bodySnapshot.bmi === "number"
                  ? `${formatNumber(bodySnapshot.bmi, 1)} kg/m²`
                  : "Need weight and height"
              }
              meta={
                typeof bodySnapshot.bmi === "number"
                  ? "Based on latest weight and height"
                  : undefined
              }
            />
          </dl>
        </Card>
        <Card className={styles.snapshotCard}>
          <div className={styles.cardHeader}>
            <h3 className={styles.sectionTitle}>Nutrition</h3>
            <p className={styles.sectionSubtitle}>Today vs targets</p>
          </div>
          <dl className={styles.snapshotList}>
            <ProgressStat
              label="Calories"
              total={nutritionTotals.calories}
              unit="kcal"
              target={mealTargets.calories}
            />
            <ProgressStat
              label="Fat"
              total={nutritionTotals.fat}
              unit="g"
              target={mealTargets.fat}
            />
            <ProgressStat
              label="Saturates"
              total={nutritionTotals.saturates}
              unit="g"
              target={mealTargets.saturates}
            />
            <ProgressStat
              label="Carbohydrates"
              total={nutritionTotals.carbohydrates}
              unit="g"
              target={mealTargets.carbohydrates}
            />
            <ProgressStat
              label="Sugars"
              total={nutritionTotals.sugars}
              unit="g"
              target={mealTargets.sugars}
            />
            <ProgressStat
              label="Fibre"
              total={nutritionTotals.fibre}
              unit="g"
              target={mealTargets.fibre}
            />
            <ProgressStat
              label="Protein"
              total={nutritionTotals.protein}
              unit="g"
              target={mealTargets.protein}
            />
            <ProgressStat
              label="Salt"
              total={nutritionTotals.salt}
              unit="g"
              target={mealTargets.salt}
            />
          </dl>
        </Card>
        <Card className={styles.snapshotCard}>
          <div className={styles.cardHeader}>
            <h3 className={styles.sectionTitle}>Cognitive tests</h3>
            <p className={styles.sectionSubtitle}>Most recent score</p>
          </div>
          <dl className={styles.snapshotList}>
            <SnapshotRow
              label={cognitiveSnapshot ? cognitiveSnapshot.label : "Latest result"}
              value={cognitiveSnapshot ? cognitiveSnapshot.summary : "No tests logged yet"}
              meta={cognitiveSnapshot ? formatDateTime(cognitiveSnapshot.occurredAt) : undefined}
            />
          </dl>
        </Card>
      </div>
    </section>
  );
}

function isToday(timestamp: number): boolean {
  const target = new Date(timestamp);
  const now = new Date();
  return (
    target.getFullYear() === now.getFullYear() &&
    target.getMonth() === now.getMonth() &&
    target.getDate() === now.getDate()
  );
}

function formatDateLabel(date: Date): string {
  return date.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function buildPkDoses(entries: Entry[], drug: Drug): PkDoseMarker[] {
  return entries
    .filter((entry) => entry.type === "medication")
    .map((entry) => {
      const medication = getMedicationSnapshot(entry);
      if (!medication) {
        return undefined;
      }

      const resolvedDrug = resolveDrugForMedication(medication, [drug]);
      if (!resolvedDrug || resolvedDrug.id !== drug.id) {
        return undefined;
      }

      const doseMg = getMedicationDose(medication);
      if (!isPositiveFiniteNumber(doseMg)) {
        return undefined;
      }

      const withFood = medication.withFood === true;
      return {
        id: entry.id,
        time: entry.occurredAt,
        doseMg,
        withFood,
        label: `${resolvedDrug.name} ${formatDoseLabel(doseMg, medication.doseUnit)}`,
      } as PkDoseMarker;
    })
    .filter((dose): dose is PkDoseMarker => Boolean(dose))
    .sort((left, right) => left.time - right.time);
}

function resolveLatestTodayDrugProfile(entries: Entry[], drugs: Drug[]): Drug | undefined {
  for (const entry of entries) {
    if (entry.type !== "medication") {
      continue;
    }

    const medication = getMedicationSnapshot(entry);
    if (!medication) {
      continue;
    }

    const resolvedDrug = resolveDrugForMedication(medication, drugs);
    if (resolvedDrug) {
      return resolvedDrug;
    }
  }

  return undefined;
}

function resolveDrugForMedication(
  medication: MedicationSnapshot,
  drugs: Drug[],
): Drug | undefined {
  if (typeof medication.drugId === "string") {
    const byId = drugs.find((drug) => drug.id === medication.drugId);
    if (byId) {
      return byId;
    }
  }

  const candidates = [medication.brand, medication.drugName, medication.medicationType]
    .filter((value): value is string => typeof value === "string")
    .map(normalizeDrugIdentifier);

  if (candidates.length === 0) {
    return undefined;
  }

  return drugs.find((drug) => {
    const normalizedId = normalizeDrugIdentifier(drug.id);
    const normalizedName = normalizeDrugIdentifier(drug.name);
    return candidates.some(
      (candidate) => candidate === normalizedId || candidate === normalizedName,
    );
  });
}

function getMedicationDose(medication: MedicationSnapshot): number | undefined {
  if (typeof medication.dose === "number" && Number.isFinite(medication.dose)) {
    return medication.dose;
  }

  return undefined;
}

function formatDoseLabel(dose: number, unit?: string): string {
  const normalizedUnit = typeof unit === "string" && unit.trim() ? unit.trim() : "mg";
  return `${dose} ${normalizedUnit}`;
}

function normalizeDrugIdentifier(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_");
}

interface MedicationSnapshot {
  drugName?: string;
  medicationType?: string;
  brand?: string;
  dose?: number;
  doseUnit?: string;
  drugId?: string;
  withFood?: boolean;
}

function getMedicationSnapshot(entry: Entry): MedicationSnapshot | undefined {
  if (entry.type !== "medication" || typeof entry.data !== "object" || entry.data === null) {
    return undefined;
  }

  const data = entry.data as Record<string, unknown>;
  const doseValue = data.dose;
  const parsedDose =
    typeof doseValue === "number"
      ? doseValue
      : typeof doseValue === "string"
        ? Number.parseFloat(doseValue)
        : undefined;

  return {
    drugName: typeof data.drugName === "string" ? data.drugName : undefined,
    medicationType: typeof data.medicationType === "string" ? data.medicationType : undefined,
    brand: typeof data.brand === "string" ? data.brand : undefined,
    dose: typeof parsedDose === "number" && Number.isFinite(parsedDose) ? parsedDose : undefined,
    doseUnit: typeof data.doseUnit === "string" ? data.doseUnit : undefined,
    drugId: typeof data.drugId === "string" ? data.drugId : undefined,
    withFood: data.withFood === true,
  };
}

function isPositiveFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

interface BloodPressureSnapshot {
  systolic: number;
  diastolic: number;
  occurredAt: number;
}

interface HeartRateSnapshot {
  bpm: number;
  occurredAt: number;
}

interface HeartSnapshot {
  bloodPressure?: BloodPressureSnapshot;
  heartRate?: HeartRateSnapshot;
  meanHeartRate?: { bpm: number; count: number };
}

function buildHeartSnapshot(entries: Entry[], now = Date.now()): HeartSnapshot {
  const bloodPressureEntry = entries.find((entry) => entry.type === "blood-pressure");
  const heartRateEntry = entries.find((entry) => entry.type === "heart-rate");
  const hourAgo = now - 60 * 60 * 1000;

  const heartRatesPastHour = entries
    .filter((entry) => entry.type === "heart-rate" && entry.occurredAt >= hourAgo)
    .map((entry) => getNumericFieldFromData(entry.data, "bpm"))
    .filter((value): value is number => Number.isFinite(value));

  const meanHeartRate =
    heartRatesPastHour.length > 1
      ? heartRatesPastHour.reduce((sum, value) => sum + value, 0) / heartRatesPastHour.length
      : undefined;

  return {
    bloodPressure: normalizeBloodPressure(bloodPressureEntry),
    heartRate: normalizeHeartRate(heartRateEntry),
    meanHeartRate: meanHeartRate
      ? { bpm: meanHeartRate, count: heartRatesPastHour.length }
      : undefined,
  };
}

function normalizeBloodPressure(entry: Entry | undefined): BloodPressureSnapshot | undefined {
  if (!entry || entry.type !== "blood-pressure") {
    return undefined;
  }

  const systolic = getNumericFieldFromData(entry.data, "systolic");
  const diastolic = getNumericFieldFromData(entry.data, "diastolic");
  if (!isFiniteNumber(systolic) || !isFiniteNumber(diastolic)) {
    return undefined;
  }

  return {
    systolic,
    diastolic,
    occurredAt: entry.occurredAt,
  };
}

function normalizeHeartRate(entry: Entry | undefined): HeartRateSnapshot | undefined {
  if (!entry || entry.type !== "heart-rate") {
    return undefined;
  }

  const bpm = getNumericFieldFromData(entry.data, "bpm");
  if (!isFiniteNumber(bpm)) {
    return undefined;
  }

  return {
    bpm,
    occurredAt: entry.occurredAt,
  };
}

function getNumericFieldFromData(
  data: Record<string, unknown>,
  field: string,
): number | undefined {
  const value = data[field];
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

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function formatBloodPressure(bloodPressure: BloodPressureSnapshot): string {
  return `${Math.round(bloodPressure.systolic)}/${Math.round(bloodPressure.diastolic)} mmHg`;
}

interface WeightSnapshot {
  value: number;
  unit: WeightUnit;
  occurredAt: number;
}

interface HeightSnapshot {
  value: number;
  unit: HeightUnit | "in";
  occurredAt: number;
}

interface BodySnapshot {
  weight?: WeightSnapshot;
  height?: HeightSnapshot;
  bmi?: number;
}

function buildBodySnapshot(entries: Entry[]): BodySnapshot {
  const weightEntry = entries.find((entry) => entry.type === "weight");
  const heightEntry = entries.find((entry) => entry.type === "height");

  const weight = normalizeWeight(weightEntry);
  const height = normalizeHeight(heightEntry);
  const bmi = weight && height ? computeBmi(weight, height) : undefined;

  return { weight, height, bmi };
}

function normalizeWeight(entry: Entry | undefined): WeightSnapshot | undefined {
  if (!entry || entry.type !== "weight") {
    return undefined;
  }

  const value = getNumericFieldFromData(entry.data, "value");
  const unit = resolveWeightUnit(entry.data.unit);
  if (!isFiniteNumber(value) || !unit) {
    return undefined;
  }

  return {
    value,
    unit,
    occurredAt: entry.occurredAt,
  };
}

function resolveWeightUnit(value: unknown): WeightUnit | undefined {
  return value === "kg" || value === "lbs" ? value : undefined;
}

function normalizeHeight(entry: Entry | undefined): HeightSnapshot | undefined {
  if (!entry || entry.type !== "height") {
    return undefined;
  }

  const value = getNumericFieldFromData(entry.data, "value");
  const unit = resolveHeightUnit(entry.data.unit);
  if (!isFiniteNumber(value) || !unit) {
    return undefined;
  }

  return {
    value,
    unit,
    occurredAt: entry.occurredAt,
  };
}

function resolveHeightUnit(value: unknown): HeightUnit | "in" | undefined {
  if (value === "cm" || value === "ft_in" || value === "in") {
    return value;
  }
  return undefined;
}

const METRES_PER_INCH = 0.0254;

function computeBmi(weight: WeightSnapshot, height: HeightSnapshot): number | undefined {
  const weightKg = convertWeightValue(weight.value, weight.unit, "kg");
  const heightInches = normalizeStoredHeightInches(height.value, height.unit);
  if (!isFiniteNumber(weightKg) || !isFiniteNumber(heightInches) || heightInches <= 0) {
    return undefined;
  }

  const heightMetres = heightInches * METRES_PER_INCH;
  return weightKg / (heightMetres * heightMetres);
}

interface MealTotals {
  calories: number;
  protein: number;
  carbohydrates: number;
  fat: number;
  saturates: number;
  sugars: number;
  fibre: number;
  salt: number;
}

function summarizeMeals(entries: Entry[]): MealTotals {
  return entries
    .filter((entry) => entry.type === "meal")
    .reduce<MealTotals>(
      (totals, entry) => ({
        calories: totals.calories + (getNumericFieldFromData(entry.data, "calories") ?? 0),
        protein: totals.protein + (getNumericFieldFromData(entry.data, "protein") ?? 0),
        carbohydrates:
          totals.carbohydrates + (getNumericFieldFromData(entry.data, "carbohydrates") ?? 0),
        fat: totals.fat + (getNumericFieldFromData(entry.data, "fat") ?? 0),
        saturates: totals.saturates + (getNumericFieldFromData(entry.data, "saturates") ?? 0),
        sugars: totals.sugars + (getNumericFieldFromData(entry.data, "sugars") ?? 0),
        fibre: totals.fibre + (getNumericFieldFromData(entry.data, "fibre") ?? 0),
        salt: totals.salt + (getNumericFieldFromData(entry.data, "salt") ?? 0),
      }),
      { calories: 0, protein: 0, carbohydrates: 0, fat: 0, saturates: 0, sugars: 0, fibre: 0, salt: 0 },
    );
}

function normalizeMealTargets(raw?: MealTargets): MealTargets {
  if (!raw) {
    return {};
  }

  const normalized: MealTargets = {};
  if (isNonNegativeNumber(raw.calories)) {
    normalized.calories = raw.calories;
  }
  if (isNonNegativeNumber(raw.protein)) {
    normalized.protein = raw.protein;
  }
  if (isNonNegativeNumber(raw.carbohydrates)) {
    normalized.carbohydrates = raw.carbohydrates;
  }
  if (isNonNegativeNumber(raw.fat)) {
    normalized.fat = raw.fat;
  }
  if (isNonNegativeNumber(raw.saturates)) {
    normalized.saturates = raw.saturates;
  }
  if (isNonNegativeNumber(raw.sugars)) {
    normalized.sugars = raw.sugars;
  }
  if (isNonNegativeNumber(raw.fibre)) {
    normalized.fibre = raw.fibre;
  }
  if (isNonNegativeNumber(raw.salt)) {
    normalized.salt = raw.salt;
  }

  return normalized;
}

function isNonNegativeNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

interface CognitiveSnapshot {
  label: string;
  summary: string;
  occurredAt: number;
}

function buildCognitiveSnapshot(entries: Entry[]): CognitiveSnapshot | undefined {
  const latest = entries.find((entry) => entry.type === "cognitive-test");
  if (!latest) {
    return undefined;
  }

  const data = asCognitiveTestData(latest.data);
  if (!data) {
    return undefined;
  }

  return {
    label: formatCognitiveLabel(data),
    summary: summarizeCognitiveResult(data),
    occurredAt: latest.occurredAt,
  };
}

function asCognitiveTestData(value: unknown): CognitiveTestData | undefined {
  if (!value || typeof value !== "object") {
    return undefined;
  }

  const data = value as Record<string, unknown>;
  const testType = data.testType;
  if (
    testType === "reaction_time" ||
    testType === "n_back" ||
    testType === "trail_making" ||
    testType === "digit_span"
  ) {
    return data as unknown as CognitiveTestData;
  }

  return undefined;
}

function summarizeCognitiveResult(result: CognitiveTestData): string {
  if (result.testType === "reaction_time") {
    const median = Number.isFinite(result.medianRtMs)
      ? `${Math.round(result.medianRtMs)} ms`
      : "—";
    const cv = Number.isFinite(result.cv) ? formatNumber(result.cv, 2) : "—";
    return `Median ${median} · CV ${cv}`;
  }

  if (result.testType === "n_back") {
    const accuracyPercent =
      typeof result.accuracy === "number" && Number.isFinite(result.accuracy)
        ? Math.round(result.accuracy * 100)
        : undefined;
    return `d' ${formatNumber(result.dPrime, 2)}${
      accuracyPercent !== undefined ? ` · ${accuracyPercent}% accuracy` : ""
    }`;
  }

  if (result.testType === "trail_making") {
    const seconds = Number.isFinite(result.completionTimeMs)
      ? Math.round(result.completionTimeMs / 1000)
      : undefined;
    const errors =
      typeof result.errorCount === "number" && Number.isFinite(result.errorCount)
        ? result.errorCount
        : undefined;
    return `Part ${result.part}${seconds !== undefined ? ` · ${seconds}s` : ""}${
      errors !== undefined ? ` · Errors ${errors}` : ""
    }`;
  }

  const modeLabel = capitalize(result.mode);
  return `${modeLabel} max span ${result.maxSpan}`;
}

function formatCognitiveLabel(result: CognitiveTestData): string {
  if (result.testType === "reaction_time") {
    return `Reaction time (${capitalize(result.mode)})`;
  }
  if (result.testType === "n_back") {
    return `N-back (${result.nLevel}-back)`;
  }
  if (result.testType === "trail_making") {
    return `Trail Making (Part ${result.part})`;
  }
  return `Digit Span (${capitalize(result.mode)})`;
}

function formatDateTime(timestamp: number): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(timestamp));
}

function capitalize(value: string): string {
  return value.length === 0 ? value : `${value[0].toUpperCase()}${value.slice(1)}`;
}
interface SnapshotRowProps {
  label: string;
  value: string;
  meta?: string;
}

function SnapshotRow({ label, value, meta }: SnapshotRowProps) {
  return (
    <div className={styles.snapshotRow}>
      <dt className={styles.snapshotLabel}>{label}</dt>
      <dd className={styles.snapshotValueBlock}>
        <span className={styles.snapshotValue}>{value}</span>
        <span className={styles.snapshotMeta}>{meta ?? "—"}</span>
      </dd>
    </div>
  );
}

interface ProgressStatProps {
  label: string;
  total: number;
  unit: string;
  target?: number;
}

function ProgressStat({ label, total, unit, target }: ProgressStatProps) {
  const safeTotal = Number.isFinite(total) ? total : 0;
  const hasTarget = typeof target === "number" && Number.isFinite(target) && target > 0;
  const progress = hasTarget ? Math.min((safeTotal / target) * 100, 100) : 0;

  return (
    <div className={styles.snapshotRow}>
      <dt className={styles.snapshotLabel}>{label}</dt>
      <dd className={styles.progressValueBlock}>
        <div className={styles.progressHeader}>
          <span className={styles.snapshotValue}>
            {`${formatNumber(safeTotal, unit === "kcal" ? 0 : 1)} ${unit}`}
          </span>
          <span className={styles.snapshotMeta}>
            {hasTarget
              ? `${formatNumber(safeTotal, unit === "kcal" ? 0 : 1)} / ${formatNumber(target, unit === "kcal" ? 0 : 1)} ${unit}`
              : "No target set"}
          </span>
        </div>
        {hasTarget ? (
          <div className={styles.progressBar} aria-hidden="true">
            <div className={styles.progressBarFill} style={{ width: `${progress}%` }} />
          </div>
        ) : null}
      </dd>
    </div>
  );
}
