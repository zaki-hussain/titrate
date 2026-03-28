import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/Button/Button";
import { Input } from "@/components/Input/Input";
import { Select } from "@/components/Select/Select";
import { useSetting } from "@/db/hooks";
import { createEntry } from "@/db/operations";
import type { HeightSource, HeightUnit } from "@/types/metrics";
import { GLOBAL_HEIGHT_UNIT_KEY } from "@/types/settings";
import {
  inchesToCm,
  inchesToFeetInches,
  normalizeInchesFromFeetInches,
} from "@/features/settings/measurement";
import styles from "@/features/height/HeightForm.module.css";

const SOURCE_OPTIONS: Array<{ value: HeightSource; label: string }> = [
  { value: "manual", label: "Manual" },
  { value: "api", label: "API" },
  { value: "device", label: "Device" },
];

interface HeightFormErrors {
  value?: string;
  feet?: string;
  inches?: string;
  occurredAt?: string;
}

export function HeightForm() {
  const navigate = useNavigate();
  const globalHeightUnitSetting = useSetting<HeightUnit>(GLOBAL_HEIGHT_UNIT_KEY);
  const heightUnit: HeightUnit = globalHeightUnitSetting?.value ?? "cm";

  const [value, setValue] = useState("");
  const [feet, setFeet] = useState("");
  const [inches, setInches] = useState("");
  const [source, setSource] = useState<HeightSource>("manual");
  const [occurredAt, setOccurredAt] = useState(toDateTimeLocalString(new Date()));
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<HeightFormErrors>({});
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const nextErrors: HeightFormErrors = {};
    const occurredAtTimestamp = new Date(occurredAt).getTime();
    let storedHeightInches = Number.NaN;

    if (heightUnit === "ft_in") {
      const parsedFeet = Number.parseInt(feet, 10);
      const parsedInches = Number.parseFloat(inches);
      if (!Number.isFinite(parsedFeet) || parsedFeet < 0) {
        nextErrors.feet = "Enter feet as 0 or greater.";
      }
      if (!Number.isFinite(parsedInches) || parsedInches < 0 || parsedInches >= 12) {
        nextErrors.inches = "Enter inches between 0 and 11.99.";
      }
      if (!nextErrors.feet && !nextErrors.inches) {
        storedHeightInches = normalizeInchesFromFeetInches(parsedFeet, parsedInches);
      }
    } else {
      const numericValue = Number.parseFloat(value);
      if (!Number.isFinite(numericValue) || numericValue <= 0) {
        nextErrors.value = "Enter a valid height value.";
      } else {
        storedHeightInches = numericValue / inchesToCm(1);
      }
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
        type: "height",
        occurredAt: occurredAtTimestamp,
        data: {
          value: Number(storedHeightInches.toFixed(4)),
          unit: "in",
          source,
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
      {heightUnit === "ft_in" ? (
        <div className={styles.dualRow}>
          <Input
            label="Feet"
            type="number"
            value={feet}
            onChange={(next) => {
              setFeet(next);
              setErrors((current) => ({ ...current, feet: undefined }));
            }}
            min={0}
            step={1}
            inputMode="numeric"
            error={errors.feet}
          />
          <Input
            label="Inches"
            type="number"
            value={inches}
            onChange={(next) => {
              setInches(next);
              setErrors((current) => ({ ...current, inches: undefined }));
            }}
            min={0}
            max={11.99}
            step={0.01}
            inputMode="decimal"
            error={errors.inches}
          />
        </div>
      ) : (
        <Input
          label="Height (cm)"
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
      )}
      <p className={styles.helperText}>
        Stored as total inches. Display converts to your global setting.
      </p>

      <Select
        label="Source"
        value={source}
        onChange={(next) => {
          if (isHeightSource(next)) {
            setSource(next);
          }
        }}
        options={SOURCE_OPTIONS}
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

      <div className={styles.notesField}>
        <label className={styles.notesLabel} htmlFor="height-notes">
          Notes (optional)
        </label>
        <textarea
          id="height-notes"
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

function isHeightSource(value: string): value is HeightSource {
  return SOURCE_OPTIONS.some((option) => option.value === value);
}

function toDateTimeLocalString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}
