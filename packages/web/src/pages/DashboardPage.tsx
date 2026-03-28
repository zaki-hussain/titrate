import { Card } from "@/components/Card/Card";
import { useCustomDrugs, useEntries } from "@/db/hooks";
import { DRUG_LIBRARY } from "@/data/drug-library";
import {
  PkCurveChart,
  type PkDoseMarker,
} from "@/features/pharmacokinetics/PkCurveChart";
import { formatNumber } from "@/features/settings/measurement";
import type { Drug, Entry } from "@/types/metrics";
import styles from "@/pages/DashboardPage.module.css";

export function DashboardPage() {
  const entries = useEntries();
  const customDrugs = useCustomDrugs();
  const availableDrugs = [...DRUG_LIBRARY, ...customDrugs];
  const todayEntries = entries.filter((entry) => isToday(entry.occurredAt));
  const heartSnapshot = buildHeartSnapshot(entries);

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
            <div className={styles.snapshotRow}>
              <dt className={styles.snapshotLabel}>Blood pressure</dt>
              <dd className={styles.snapshotValueBlock}>
                <span className={styles.snapshotValue}>
                  {heartSnapshot.bloodPressure
                    ? formatBloodPressure(heartSnapshot.bloodPressure)
                    : "Not recorded"}
                </span>
                <span className={styles.snapshotMeta}>
                  {heartSnapshot.bloodPressure
                    ? formatDateTime(heartSnapshot.bloodPressure.occurredAt)
                    : "—"}
                </span>
              </dd>
            </div>
            <div className={styles.snapshotRow}>
              <dt className={styles.snapshotLabel}>Heart rate</dt>
              <dd className={styles.snapshotValueBlock}>
                <span className={styles.snapshotValue}>
                  {heartSnapshot.heartRate
                    ? `${heartSnapshot.heartRate.bpm} bpm`
                    : "Not recorded"}
                </span>
                <span className={styles.snapshotMeta}>
                  {heartSnapshot.heartRate
                    ? formatDateTime(heartSnapshot.heartRate.occurredAt)
                    : "—"}
                </span>
              </dd>
            </div>
            <div className={styles.snapshotRow}>
              <dt className={styles.snapshotLabel}>Mean (past hour)</dt>
              <dd className={styles.snapshotValueBlock}>
                <span className={styles.snapshotValue}>
                  {heartSnapshot.meanHeartRate
                    ? `${formatNumber(heartSnapshot.meanHeartRate.bpm, 1)} bpm`
                    : "Not enough data"}
                </span>
                <span className={styles.snapshotMeta}>
                  {heartSnapshot.meanHeartRate
                    ? `${heartSnapshot.meanHeartRate.count} readings`
                    : "Need 2+ readings"}
                </span>
              </dd>
            </div>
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
  if (!Number.isFinite(systolic) || !Number.isFinite(diastolic)) {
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
  if (!Number.isFinite(bpm)) {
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

function formatBloodPressure(bloodPressure: BloodPressureSnapshot): string {
  return `${Math.round(bloodPressure.systolic)}/${Math.round(bloodPressure.diastolic)} mmHg`;
}

function formatDateTime(timestamp: number): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(timestamp));
}
