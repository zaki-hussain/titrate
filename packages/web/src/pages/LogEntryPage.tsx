import { useMemo, useState } from "react";
import { Pill, HeartPulse, Scale } from "lucide-react";
import { Card } from "@/components/Card/Card";
import { MedicationForm } from "@/features/medications/MedicationForm";
import styles from "@/pages/LogEntryPage.module.css";

type LogMetricType = "medication" | "blood-pressure" | "weight";

interface MetricOption {
  id: LogMetricType;
  label: string;
  Icon: typeof Pill;
}

const METRIC_OPTIONS: MetricOption[] = [
  { id: "medication", label: "Medication", Icon: Pill },
  { id: "blood-pressure", label: "Blood Pressure", Icon: HeartPulse },
  { id: "weight", label: "Weight", Icon: Scale },
];

export function LogEntryPage() {
  const [selectedMetric, setSelectedMetric] = useState<LogMetricType>("medication");

  const selectedMetricLabel = useMemo(
    () => METRIC_OPTIONS.find((option) => option.id === selectedMetric)?.label ?? "",
    [selectedMetric],
  );

  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <h2 className={styles.title}>Log Entry</h2>
        <p className={styles.subtitle}>Select a metric type and save your entry.</p>
      </header>

      <div className={styles.metricGrid} role="radiogroup" aria-label="Metric type">
        {METRIC_OPTIONS.map((option) => {
          const isActive = option.id === selectedMetric;
          const Icon = option.Icon;
          return (
            <Card
              key={option.id}
              className={`${styles.metricCard} ${isActive ? styles.metricCardActive : ""}`}
              role="button"
              tabIndex={0}
              aria-pressed={isActive}
              onClick={() => setSelectedMetric(option.id)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setSelectedMetric(option.id);
                }
              }}
            >
              <Icon className={styles.metricIcon} aria-hidden="true" />
              <span className={styles.metricLabel}>{option.label}</span>
            </Card>
          );
        })}
      </div>

      <section className={styles.formPanel} aria-label={`${selectedMetricLabel} form`}>
        {selectedMetric === "medication" ? <MedicationForm /> : null}
        {selectedMetric === "blood-pressure" ? (
          <Card className={styles.placeholderCard}>
            <h3 className={styles.placeholderTitle}>Blood Pressure form coming next</h3>
            <p className={styles.placeholderText}>
              This form is implemented in Task 10.
            </p>
          </Card>
        ) : null}
        {selectedMetric === "weight" ? (
          <Card className={styles.placeholderCard}>
            <h3 className={styles.placeholderTitle}>Weight form coming next</h3>
            <p className={styles.placeholderText}>This form is implemented in Task 10.</p>
          </Card>
        ) : null}
      </section>
    </section>
  );
}
