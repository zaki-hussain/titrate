import { Link } from "react-router-dom";
import { HeartPulse, Pill, Plus, Scale, type LucideIcon } from "lucide-react";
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
  const medicationCount = todayEntries.filter(
    (entry) => entry.type === "medication",
  ).length;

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
          value={formatLatestWeight(todayEntries)}
          detail="latest today"
          to="/log?type=weight"
        />
        <SummaryLinkCard icon={Plus} label="+ Add entry" value="" detail="" to="/log" accent />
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
