import { useEffect, useState, type ReactElement } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Activity,
  HeartPulse,
  Pill,
  Ruler,
  Scale,
  StickyNote,
  UtensilsCrossed,
} from "lucide-react";
import { Card, PageHeader } from "@/components/ui";
import { BloodPressureForm } from "@/features/blood-pressure/BloodPressureForm";
import { HeartRateForm } from "@/features/heart-rate/HeartRateForm";
import { HeightForm } from "@/features/height/HeightForm";
import { MealForm } from "@/features/meals/MealForm";
import { MedicationForm } from "@/features/medications/MedicationForm";
import { NoteForm } from "@/features/notes/NoteForm";
import { WeightForm } from "@/features/weight/WeightForm";
import styles from "@/pages/LogEntryPage.module.css";

const METRICS = [
  { id: "medication", label: "Dose", Icon: Pill },
  { id: "blood-pressure", label: "BP", Icon: HeartPulse },
  { id: "heart-rate", label: "Pulse", Icon: Activity },
  { id: "meal", label: "Meal", Icon: UtensilsCrossed },
  { id: "weight", label: "Weight", Icon: Scale },
  { id: "height", label: "Height", Icon: Ruler },
  { id: "note", label: "Note", Icon: StickyNote },
] as const;

type MetricId = (typeof METRICS)[number]["id"];

const FORMS: Record<MetricId, () => ReactElement> = {
  medication: MedicationForm,
  "blood-pressure": BloodPressureForm,
  "heart-rate": HeartRateForm,
  meal: MealForm,
  weight: WeightForm,
  height: HeightForm,
  note: NoteForm,
};

export function LogEntryPage() {
  const [searchParams] = useSearchParams();
  const [selected, setSelected] = useState<MetricId>(() =>
    parseMetricId(searchParams.get("type")),
  );

  useEffect(() => {
    setSelected(parseMetricId(searchParams.get("type")));
  }, [searchParams]);

  const ActiveForm = FORMS[selected];
  const activeLabel = METRICS.find((metric) => metric.id === selected)!.label;

  return (
    <div className={styles.page}>
      <PageHeader title="Log" />

      <div className={styles.tabs} role="tablist" aria-label="Entry type">
        {METRICS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={id === selected}
            className={`${styles.tab} ${id === selected ? styles.tabActive : ""}`}
            onClick={() => setSelected(id)}
          >
            <Icon size={17} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      <Card padding="lg" role="tabpanel" aria-label={activeLabel} className={styles.formCard}>
        <ActiveForm />
      </Card>
    </div>
  );
}

function parseMetricId(value: string | null): MetricId {
  const match = METRICS.find((metric) => metric.id === value);
  return match?.id ?? "medication";
}
