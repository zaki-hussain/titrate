import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/Button/Button";
import { Input } from "@/components/Input/Input";
import { createEntry } from "@/db/operations";
import styles from "@/features/heart-rate/HeartRateForm.module.css";

interface HeartRateFormErrors {
  bpm?: string;
  occurredAt?: string;
}

export function HeartRateForm() {
  const navigate = useNavigate();
  const [bpm, setBpm] = useState("");
  const [occurredAt, setOccurredAt] = useState(toDateTimeLocalString(new Date()));
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<HeartRateFormErrors>({});
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const nextErrors: HeartRateFormErrors = {};
    const bpmValue = Number.parseInt(bpm, 10);
    const occurredAtTimestamp = new Date(occurredAt).getTime();

    if (!Number.isFinite(bpmValue) || bpmValue <= 0) {
      nextErrors.bpm = "Enter a valid heart rate value.";
    }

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
        type: "heart-rate",
        occurredAt: occurredAtTimestamp,
        data: {
          bpm: bpmValue,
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
        label="Heart Rate (bpm)"
        type="number"
        value={bpm}
        onChange={(value) => {
          setBpm(value);
          setErrors((current) => ({ ...current, bpm: undefined }));
        }}
        min={1}
        step={1}
        error={errors.bpm}
      />

      <Input
        label="Time"
        type="datetime-local"
        value={occurredAt}
        onChange={(value) => {
          setOccurredAt(value);
          setErrors((current) => ({ ...current, occurredAt: undefined }));
        }}
        error={errors.occurredAt}
      />
      <p className={styles.helperText}>Defaults to now. You can edit if logging later.</p>

      <div className={styles.notesField}>
        <label className={styles.notesLabel} htmlFor="heart-rate-notes">
          Notes (optional)
        </label>
        <textarea
          id="heart-rate-notes"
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
