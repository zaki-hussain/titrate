import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Pill,
  HeartPulse,
  Scale,
  Ruler,
  StickyNote,
  UtensilsCrossed,
} from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { Card } from "@/components/Card/Card";
import { BloodPressureForm } from "@/features/blood-pressure/BloodPressureForm";
import { HeartRateForm } from "@/features/heart-rate/HeartRateForm";
import { HeightForm } from "@/features/height/HeightForm";
import { MedicationForm } from "@/features/medications/MedicationForm";
import { MealForm } from "@/features/meals/MealForm";
import { NoteForm } from "@/features/notes/NoteForm";
import { WeightForm } from "@/features/weight/WeightForm";
import styles from "@/pages/LogEntryPage.module.css";

type LogMetricType =
  | "medication"
  | "blood-pressure"
  | "heart-rate"
  | "weight"
  | "height"
  | "meal"
  | "note";

interface MetricOption {
  id: LogMetricType;
  label: string;
  Icon: typeof Pill;
}

const METRIC_OPTIONS: MetricOption[] = [
  { id: "medication", label: "Medication", Icon: Pill },
  { id: "blood-pressure", label: "Blood Pressure", Icon: HeartPulse },
  { id: "heart-rate", label: "Heart Rate", Icon: Activity },
  { id: "weight", label: "Weight", Icon: Scale },
  { id: "height", label: "Height", Icon: Ruler },
  { id: "meal", label: "Meal", Icon: UtensilsCrossed },
  { id: "note", label: "Note", Icon: StickyNote },
];

export function LogEntryPage() {
  const [searchParams] = useSearchParams();
  const [selectedMetric, setSelectedMetric] = useState<LogMetricType>(() =>
    parseMetricType(searchParams.get("type")),
  );

  useEffect(() => {
    setSelectedMetric(parseMetricType(searchParams.get("type")));
  }, [searchParams]);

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
        {selectedMetric === "blood-pressure" ? <BloodPressureForm /> : null}
        {selectedMetric === "heart-rate" ? <HeartRateForm /> : null}
        {selectedMetric === "weight" ? <WeightForm /> : null}
        {selectedMetric === "height" ? <HeightForm /> : null}
        {selectedMetric === "meal" ? <MealForm /> : null}
        {selectedMetric === "note" ? <NoteForm /> : null}
      </section>
    </section>
  );
}

function parseMetricType(value: string | null): LogMetricType {
  if (
    value === "blood-pressure" ||
    value === "heart-rate" ||
    value === "weight" ||
    value === "height" ||
    value === "meal" ||
    value === "note" ||
    value === "medication"
  ) {
    return value;
  }

  return "medication";
}
