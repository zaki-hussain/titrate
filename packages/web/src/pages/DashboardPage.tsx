import { Link } from "react-router-dom";
import {
  Brain,
  HeartPulse,
  Pill,
  Plus,
  Ruler,
  Scale,
  StickyNote,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import { EntryCard } from "@/components/EntryCard/EntryCard";
import { Card } from "@/components/Card/Card";
import { useCustomDrugs, useEntries, useSetting } from "@/db/hooks";
import { DRUG_LIBRARY } from "@/data/drug-library";
import {
  PkCurveChart,
  type PkDoseMarker,
} from "@/features/pharmacokinetics/PkCurveChart";
import {
  formatHeightForDisplay,
  formatWeightForDisplay,
  DEFAULT_HEIGHT_UNIT,
  DEFAULT_WEIGHT_UNIT,
  resolveDisplayWeightUnit,
} from "@/features/settings/measurement";
import type { Drug, Entry } from "@/types/metrics";
import styles from "@/pages/DashboardPage.module.css";

const MAX_RECENT_ENTRIES = 10;

export function DashboardPage() {
  const entries = useEntries();
  const customDrugs = useCustomDrugs();
  const weightUnitSetting = useSetting<"kg" | "lbs">("weightUnit");
  const heightUnitSetting = useSetting<"cm" | "ft_in">("heightUnit");
  const availableDrugs = [...DRUG_LIBRARY, ...customDrugs];
  const displayWeightUnit = weightUnitSetting?.value ?? DEFAULT_WEIGHT_UNIT;
  const displayHeightUnit = heightUnitSetting?.value ?? DEFAULT_HEIGHT_UNIT;
  const todayEntries = entries.filter((entry) => isToday(entry.occurredAt));
  const recentEntries = todayEntries.slice(0, MAX_RECENT_ENTRIES);
  const medicationCount = todayEntries.filter((entry) => entry.type === "medication").length;
  const cognitiveTestCount = todayEntries.filter((entry) => entry.type === "cognitive-test").length;
  const mealCount = todayEntries.filter((entry) => entry.type === "meal").length;
  const noteCount = todayEntries.filter((entry) => entry.type === "note").length;

  const latestDrugProfile = resolveLatestTodayDrugProfile(todayEntries, availableDrugs);
  const pkDoses = latestDrugProfile ? buildPkDoses(todayEntries, latestDrugProfile) : [];
  const shouldShowPkChart = Boolean(latestDrugProfile && pkDoses.length > 0);

  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <h2 className={styles.title}>Today</h2>
        <p className={styles.subtitle}>Today · {formatDateLabel(new Date())}</p>
      </header>

      <div className={styles.summaryGrid}>
        <SummaryLinkCard
          icon={Pill}
          label="Medications"
          value={String(medicationCount)}
          detail="logged today"
          to="/log?type=medication"
        />
        <SummaryLinkCard
          icon={HeartPulse}
          label="Blood Pressure"
          value={formatLatestBloodPressure(todayEntries)}
          detail="latest today"
          to="/log?type=blood-pressure"
        />
        <SummaryLinkCard
          icon={Scale}
          label="Weight"
          value={formatLatestWeight(todayEntries, displayWeightUnit)}
          detail="latest today"
          to="/log?type=weight"
        />
        <SummaryLinkCard
          icon={Ruler}
          label="Height"
          value={formatLatestHeight(todayEntries, displayHeightUnit)}
          detail="latest"
          to="/log?type=height"
        />
        <SummaryLinkCard
          icon={Brain}
          label="Cognitive Tests"
          value={String(cognitiveTestCount)}
          detail="completed today"
          to="/tests"
        />
        <SummaryLinkCard
          icon={UtensilsCrossed}
          label="Meals"
          value={String(mealCount)}
          detail="logged today"
          to="/log?type=meal"
        />
        <SummaryLinkCard
          icon={StickyNote}
          label="Notes"
          value={String(noteCount)}
          detail="logged today"
          to="/log?type=note"
        />
        <SummaryLinkCard icon={Plus} label="+ Add entry" value="" detail="" to="/log" accent />
      </div>

      <div className={styles.quickActionsWrap}>
        <h3 className={styles.sectionTitle}>Quick actions</h3>
        <div className={styles.quickActionsGrid}>
          <QuickActionLink icon={Pill} label="Medication" to="/log?type=medication" />
          <QuickActionLink icon={HeartPulse} label="Blood Pressure" to="/log?type=blood-pressure" />
          <QuickActionLink icon={Scale} label="Weight" to="/log?type=weight" />
          <QuickActionLink icon={Ruler} label="Height" to="/log?type=height" />
          <QuickActionLink icon={Brain} label="Cognitive Test" to="/tests" />
          <QuickActionLink icon={UtensilsCrossed} label="Meal" to="/log?type=meal" />
          <QuickActionLink icon={StickyNote} label="Note" to="/log?type=note" />
        </div>
      </div>

      {shouldShowPkChart && latestDrugProfile ? (
        <Card className={styles.pkCard}>
          <PkCurveChart drug={latestDrugProfile} doses={pkDoses} />
        </Card>
      ) : null}

      <section className={styles.section}>
        <h3 className={styles.sectionTitle}>Recent entries</h3>
        {recentEntries.length === 0 ? (
          <Card>
            <p className={styles.emptyText}>No entries logged today yet.</p>
          </Card>
        ) : (
          <div className={styles.list}>
            {recentEntries.map((entry) => (
              <EntryCard key={entry.id} entry={entry} />
            ))}
          </div>
        )}
      </section>
    </section>
  );
}

interface SummaryStatCardProps {
  icon: LucideIcon;
  label: string;
  value: string;
  detail: string;
  to: string;
  accent?: boolean;
}

function SummaryLinkCard({
  icon: Icon,
  label,
  value,
  detail,
  to,
  accent = false,
}: SummaryStatCardProps) {
  return (
    <Link to={to} className={styles.summaryLink}>
      <Card className={`${styles.statCard} ${accent ? styles.addCard : ""}`}>
        <div className={styles.statHeader}>
          <Icon className={styles.statIcon} aria-hidden="true" />
          <p className={styles.statLabel}>{label}</p>
        </div>
        {value ? <p className={styles.statValue}>{value}</p> : null}
        {detail ? <p className={styles.statDetail}>{detail}</p> : null}
      </Card>
    </Link>
  );
}

interface QuickActionLinkProps {
  icon: LucideIcon;
  label: string;
  to: string;
}

function QuickActionLink({ icon: Icon, label, to }: QuickActionLinkProps) {
  return (
    <Link to={to} className={styles.quickAction}>
      <Icon className={styles.quickActionIcon} aria-hidden="true" />
      <span className={styles.quickActionLabel}>{label}</span>
    </Link>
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

function formatLatestBloodPressure(entries: Entry[]): string {
  const latest = entries.find((entry) => entry.type === "blood-pressure");
  if (!latest) {
    return "—";
  }

  const systolic = getNumericField(latest, "systolic");
  const diastolic = getNumericField(latest, "diastolic");
  if (systolic === undefined || diastolic === undefined) {
    return "—";
  }

  return `${Math.round(systolic)}/${Math.round(diastolic)}`;
}

function formatLatestWeight(entries: Entry[], displayWeightUnit: "kg" | "lbs"): string {
  const latest = entries.find((entry) => entry.type === "weight");
  if (!latest) {
    return "—";
  }

  const value = getNumericField(latest, "value");
  const unit = resolveDisplayWeightUnit(getStringField(latest, "unit"));
  if (value === undefined) {
    return "—";
  }

  return formatWeightForDisplay(value, unit, displayWeightUnit);
}

function formatLatestHeight(
  entries: Entry[],
  displayHeightUnit: "cm" | "ft_in",
): string {
  const latest = entries.find((entry) => entry.type === "height");
  if (!latest) {
    return "—";
  }

  const valueInInches = getNumericField(latest, "value");
  if (valueInInches === undefined) {
    return "—";
  }

  return formatHeightForDisplay(valueInInches, displayHeightUnit);
}

function getNumericField(entry: Entry, field: string): number | undefined {
  const value = (entry.data as Record<string, unknown>)[field];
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

function getStringField(entry: Entry, field: string): string | undefined {
  const value = (entry.data as Record<string, unknown>)[field];
  return typeof value === "string" ? value : undefined;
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
