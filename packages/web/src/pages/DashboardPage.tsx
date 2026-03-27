import { Link } from "react-router-dom";
import { EntryCard } from "@/components/EntryCard/EntryCard";
import { Card } from "@/components/Card/Card";
import { useEntries } from "@/db/hooks";
import type { Entry } from "@/types/metrics";
import styles from "@/pages/DashboardPage.module.css";

const MAX_RECENT_ENTRIES = 10;

export function DashboardPage() {
  const entries = useEntries();
  const todayEntries = entries.filter((entry) => isToday(entry.occurredAt));
  const recentEntries = todayEntries.slice(0, MAX_RECENT_ENTRIES);

  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <h2 className={styles.title}>Today</h2>
        <p className={styles.subtitle}>{formatDateLabel(new Date())}</p>
      </header>

      <div className={styles.summaryGrid}>
        <SummaryStatCard
          label="Medications"
          value={String(todayEntries.filter((entry) => entry.type === "medication").length)}
        />
        <SummaryStatCard
          label="Blood Pressure"
          value={formatLatestBloodPressure(todayEntries)}
        />
        <SummaryStatCard label="Weight" value={formatLatestWeight(todayEntries)} />
        <Card className={styles.addCard}>
          <Link to="/log" className={styles.addLink}>
            + Add entry
          </Link>
        </Card>
      </div>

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
  label: string;
  value: string;
}

function SummaryStatCard({ label, value }: SummaryStatCardProps) {
  return (
    <Card className={styles.statCard}>
      <p className={styles.statValue}>{value}</p>
      <p className={styles.statLabel}>{label}</p>
    </Card>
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

function formatLatestWeight(entries: Entry[]): string {
  const latest = entries.find((entry) => entry.type === "weight");
  if (!latest) {
    return "—";
  }

  const value = getNumericField(latest, "value");
  const unit = getStringField(latest, "unit");
  if (value === undefined || !unit) {
    return "—";
  }

  return `${value} ${unit}`;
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
