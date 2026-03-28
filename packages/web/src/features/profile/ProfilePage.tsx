import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { Card } from "@/components/Card/Card";
import { Input } from "@/components/Input/Input";
import { Select } from "@/components/Select/Select";
import { useEntries, useGlobalUnits, useProfile, useSetting } from "@/db/hooks";
import { setProfileField, setSetting } from "@/db/operations";
import {
  formatHeightFromInches,
  formatWeightForDisplay,
  normalizeStoredHeightInches,
} from "@/features/settings/measurement";
import { MEAL_TARGETS_KEY, type MealTargets } from "@/types/settings";
import styles from "@/features/profile/ProfilePage.module.css";

const SEX_OPTIONS = [
  { value: "", label: "Not set" },
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
];

export function ProfilePage() {
  const profile = useProfile();
  const globalUnits = useGlobalUnits();
  const weightEntries = useEntries("weight");
  const heightEntries = useEntries("height");
  const mealTargetsSetting = useSetting<MealTargets>(MEAL_TARGETS_KEY);
  const mealTargets = mealTargetsSetting?.value ?? {};

  const latestWeight = getLatestMeasurement(weightEntries, "value");
  const latestHeight = getLatestMeasurement(heightEntries, "value");

  return (
    <section className={styles.page}>
      <Link to="/settings" className={styles.backLink}>
        <ArrowLeft size={18} aria-hidden="true" />
        <span>Back to Settings</span>
      </Link>

      <h2 className={styles.title}>Profile</h2>

      <Card className={styles.card}>
        <h3 className={styles.sectionTitle}>Personal</h3>
        <div className={styles.formFields}>
          <Input
            label="Date of birth"
            type="date"
            value={profile.dateOfBirth ?? ""}
            onChange={(value) => void handleDateOfBirthChange(value)}
          />
          <Select
            label="Sex"
            value={profile.sex ?? ""}
            onChange={(value) => void handleSexChange(value)}
            options={SEX_OPTIONS}
          />
        </div>
      </Card>

      <Card className={styles.card}>
        <h3 className={styles.sectionTitle}>Meal targets</h3>
        <p className={styles.sectionHelper}>Used for dashboard nutrition progress only.</p>
        <div className={styles.targetsGrid}>
          <Input
            label="Daily calories (kcal)"
            type="number"
            inputMode="decimal"
            value={formatTargetValue(mealTargets.calories)}
            onChange={(value) => void handleMealTargetChange("calories", value, mealTargets)}
          />
          <Input
            label="Protein (g)"
            type="number"
            inputMode="decimal"
            value={formatTargetValue(mealTargets.protein)}
            onChange={(value) => void handleMealTargetChange("protein", value, mealTargets)}
          />
          <Input
            label="Carbohydrates (g)"
            type="number"
            inputMode="decimal"
            value={formatTargetValue(mealTargets.carbohydrates)}
            onChange={(value) =>
              void handleMealTargetChange("carbohydrates", value, mealTargets)
            }
          />
          <Input
            label="Fat (g)"
            type="number"
            inputMode="decimal"
            value={formatTargetValue(mealTargets.fat)}
            onChange={(value) => void handleMealTargetChange("fat", value, mealTargets)}
          />
          <Input
            label="Saturates (g)"
            type="number"
            inputMode="decimal"
            value={formatTargetValue(mealTargets.saturates)}
            onChange={(value) => void handleMealTargetChange("saturates", value, mealTargets)}
          />
          <Input
            label="Sugars (g)"
            type="number"
            inputMode="decimal"
            value={formatTargetValue(mealTargets.sugars)}
            onChange={(value) => void handleMealTargetChange("sugars", value, mealTargets)}
          />
          <Input
            label="Fibre (g)"
            type="number"
            inputMode="decimal"
            value={formatTargetValue(mealTargets.fibre)}
            onChange={(value) => void handleMealTargetChange("fibre", value, mealTargets)}
          />
          <Input
            label="Salt (g)"
            type="number"
            inputMode="decimal"
            value={formatTargetValue(mealTargets.salt)}
            onChange={(value) => void handleMealTargetChange("salt", value, mealTargets)}
          />
        </div>
      </Card>

      <Card className={styles.card}>
        <h3 className={styles.sectionTitle}>Latest measurements</h3>
        <dl className={styles.measurementList}>
          <Link className={styles.measurementRowLink} to="/log?type=weight">
            <div className={styles.measurementRow}>
              <dt className={styles.measurementLabel}>Weight</dt>
              <dd className={styles.measurementValueBlock}>
                <span className={styles.measurementValue}>
                  {latestWeight
                    ? formatWeightForDisplay(
                        latestWeight.value,
                        latestWeight.unit === "kg" || latestWeight.unit === "lbs"
                          ? latestWeight.unit
                          : "kg",
                        globalUnits.weightUnit,
                      )
                    : "Not recorded"}
                </span>
                <span className={styles.measurementMeta}>
                  {latestWeight
                    ? `Last recorded ${formatDateTime(latestWeight.recordedAt)}`
                    : "Last recorded —"}
                </span>
              </dd>
            </div>
          </Link>
          <Link className={styles.measurementRowLink} to="/log?type=height">
            <div className={styles.measurementRow}>
              <dt className={styles.measurementLabel}>Height</dt>
              <dd className={styles.measurementValueBlock}>
                <span className={styles.measurementValue}>
                  {latestHeight
                    ? formatHeightFromInches(latestHeight.valueInches, globalUnits.heightUnit)
                    : "Not recorded"}
                </span>
                <span className={styles.measurementMeta}>
                  {latestHeight
                    ? `Last recorded ${formatDateTime(latestHeight.recordedAt)}`
                    : "Last recorded —"}
                </span>
              </dd>
            </div>
          </Link>
        </dl>
      </Card>
    </section>
  );
}

async function handleDateOfBirthChange(value: string): Promise<void> {
  const isoDate = value.trim() || undefined;
  await setProfileField("dateOfBirth", isoDate);
}

async function handleSexChange(value: string): Promise<void> {
  if (value === "male" || value === "female" || value === "other") {
    await setProfileField("sex", value);
    return;
  }
  await setProfileField("sex", undefined);
}

async function handleMealTargetChange(
  key: keyof MealTargets,
  rawValue: string,
  current: MealTargets,
): Promise<void> {
  const trimmed = rawValue.trim();
  const parsed = Number.parseFloat(trimmed);
  const nextTargets: MealTargets = { ...current };

  if (!trimmed || !Number.isFinite(parsed) || parsed < 0) {
    delete nextTargets[key];
  } else {
    nextTargets[key] = parsed;
  }

  await setSetting(MEAL_TARGETS_KEY, nextTargets);
}

function formatTargetValue(value?: number): string {
  return typeof value === "number" && Number.isFinite(value) ? String(value) : "";
}

interface LatestMeasurement {
  valueInches: number;
  value: number;
  unit: "kg" | "lbs" | "in" | "cm" | "ft_in";
  recordedAt: number;
}

function getLatestMeasurement(
  entries: Array<{ occurredAt: number; data: Record<string, unknown> }>,
  valueKey: string,
): LatestMeasurement | undefined {
  const latestEntry = entries[0];
  if (!latestEntry) {
    return undefined;
  }

  const value = asNumber(latestEntry.data[valueKey]);
  if (value === undefined) {
    return undefined;
  }

  const unit = asMeasurementUnit(latestEntry.data.unit);
  if (!unit) {
    return undefined;
  }

  const valueInches = normalizeStoredHeightInches(value, unit);
  return {
    valueInches,
    value,
    unit,
    recordedAt: latestEntry.occurredAt,
  };
}

function asNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string") {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }

  return undefined;
}

function asMeasurementUnit(value: unknown): "kg" | "lbs" | "cm" | "ft_in" | "in" | undefined {
  return value === "kg" ||
    value === "lbs" ||
    value === "cm" ||
    value === "ft_in" ||
    value === "in"
    ? value
    : undefined;
}

function formatDateTime(timestamp: number): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(timestamp));
}
