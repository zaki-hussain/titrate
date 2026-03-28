import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/Button/Button";
import { Input } from "@/components/Input/Input";
import { useMeasurementSources, useSetting } from "@/db/hooks";
import { createEntry } from "@/db/operations";
import type { WeightUnit } from "@/types/metrics";
import { normalizeSourceInput } from "@/utils/sources";
import styles from "@/features/weight/WeightForm.module.css";
import { WEIGHT_UNIT_LABEL } from "@/features/settings/measurement";

const WEIGHT_UNIT_KEY = "weightUnit";

interface WeightFormErrors {
  value?: string;
  occurredAt?: string;
}

export function WeightForm() {
  const navigate = useNavigate();
  const weightUnitSetting = useSetting<WeightUnit>(WEIGHT_UNIT_KEY);
  const unit = weightUnitSetting?.value ?? "kg";
  const knownSources = useMeasurementSources();

  const [value, setValue] = useState("");
  const [source, setSource] = useState("");
  const [occurredAt, setOccurredAt] = useState(toDateTimeLocalString(new Date()));
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<WeightFormErrors>({});
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const nextErrors: WeightFormErrors = {};

    const numericValue = Number.parseFloat(value);
    if (!Number.isFinite(numericValue) || numericValue <= 0) {
      nextErrors.value = "Enter a valid weight value.";
    }

    const occurredAtTimestamp = new Date(occurredAt).getTime();
    if (!Number.isFinite(occurredAtTimestamp)) {
      nextErrors.occurredAt = "Enter a valid date and time.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    try {
      setIsSaving(true);
      await createEntry({
        type: "weight",
        occurredAt: occurredAtTimestamp,
        data: {
          value: numericValue,
          unit,
          source: normalizeSourceInput(source),
          notes: notes.trim() || undefined,
        },
      });
      navigate("/");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={(event) => void handleSave(event)}>
      <Input
        label={`Weight (${WEIGHT_UNIT_LABEL[unit]})`}
        type="number"
        value={value}
        onChange={(next) => {
          setValue(next);
          setErrors((current) => ({ ...current, value: undefined }));
        }}
        min={0}
        step={0.01}
        error={errors.value}
      />

      <Input
        label="Time"
        type="datetime-local"
        value={occurredAt}
        onChange={(next) => {
          setOccurredAt(next);
          setErrors((current) => ({ ...current, occurredAt: undefined }));
        }}
        error={errors.occurredAt}
      />
      <p className={styles.helperText}>Defaults to now. You can edit if logging later.</p>

      <Input
        label="Source (optional)"
        value={source}
        onChange={setSource}
        placeholder="Scale or device"
        suggestions={knownSources}
        autoComplete="off"
      />

      <div className={styles.notesField}>
        <label className={styles.notesLabel} htmlFor="weight-notes">
          Notes (optional)
        </label>
        <textarea
          id="weight-notes"
          className={styles.notesInput}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          rows={3}
        />
      </div>

      <Button type="submit" fullWidth disabled={isSaving}>
        {isSaving ? "Saving..." : "Save Entry"}
      </Button>
    </form>
  );
}

function toDateTimeLocalString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}
