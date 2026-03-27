import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { Card } from "@/components/Card/Card";
import { Input } from "@/components/Input/Input";
import { Select } from "@/components/Select/Select";
import { useEntries, useProfile } from "@/db/hooks";
import { setProfileField } from "@/db/operations";
import type { HeightUnit } from "@/types/metrics";
import styles from "@/features/profile/ProfilePage.module.css";

const SEX_OPTIONS = [
  { value: "", label: "Not set" },
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
];

const HEIGHT_UNIT_OPTIONS: Array<{ value: HeightUnit; label: string }> = [
  { value: "cm", label: "cm" },
  { value: "ft_in", label: "ft+in" },
];

export function ProfilePage() {
  const profile = useProfile();
  const weightEntries = useEntries("weight");
  const heightEntries = useEntries("height");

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
        <h3 className={styles.sectionTitle}>Units</h3>
        <div className={styles.formFields}>
          <span className={styles.fieldLabel}>Height unit</span>
          <div className={styles.unitControls} role="radiogroup" aria-label="Height unit">
            {HEIGHT_UNIT_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                className={`${styles.unitButton} ${
                  (profile.heightUnit ?? "cm") === option.value ? styles.unitButtonActive : ""
                }`}
                aria-pressed={(profile.heightUnit ?? "cm") === option.value}
                onClick={() => void setProfileField("heightUnit", option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      <Card className={styles.card}>
        <h3 className={styles.sectionTitle}>Latest measurements</h3>
        <dl className={styles.measurementList}>
          <div className={styles.measurementRow}>
            <dt className={styles.measurementLabel}>Weight</dt>
            <dd className={styles.measurementValueBlock}>
              <span className={styles.measurementValue}>
                {latestWeight
                  ? `${latestWeight.value} ${latestWeight.unit ?? ""}`.trim()
                  : "Not recorded"}
              </span>
              <span className={styles.measurementMeta}>
                {latestWeight
                  ? `Last recorded ${formatDateTime(latestWeight.recordedAt)}`
                  : "Last recorded —"}
              </span>
            </dd>
          </div>
          <div className={styles.measurementRow}>
            <dt className={styles.measurementLabel}>Height</dt>
            <dd className={styles.measurementValueBlock}>
              <span className={styles.measurementValue}>
                {latestHeight
                  ? `${latestHeight.value} ${latestHeight.unit ?? ""}`.trim()
                  : "Not recorded"}
              </span>
              <span className={styles.measurementMeta}>
                {latestHeight
                  ? `Last recorded ${formatDateTime(latestHeight.recordedAt)}`
                  : "Last recorded —"}
              </span>
            </dd>
          </div>
        </dl>
        <Link className={styles.logHeightLink} to="/log?type=height">
          Log new height measurement
        </Link>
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

interface LatestMeasurement {
  value: number;
  unit?: string;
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

  const unit = typeof latestEntry.data.unit === "string" ? latestEntry.data.unit : undefined;
  return {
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

function formatDateTime(timestamp: number): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(timestamp));
}
