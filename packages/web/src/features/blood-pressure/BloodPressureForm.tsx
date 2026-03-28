import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/Button/Button";
import { Input } from "@/components/Input/Input";
import { Select, type SelectOption } from "@/components/Select/Select";
import { useMeasurementSources } from "@/db/hooks";
import { createEntry } from "@/db/operations";
import type { BloodPressureArm, BloodPressurePosition } from "@/types/metrics";
import { normalizeSourceInput } from "@/utils/sources";
import styles from "@/features/blood-pressure/BloodPressureForm.module.css";

const ARM_OPTIONS: Array<SelectOption & { value: BloodPressureArm }> = [
  { value: "left", label: "Left" },
  { value: "right", label: "Right" },
];

const POSITION_OPTIONS: Array<SelectOption & { value: BloodPressurePosition }> = [
  { value: "sitting", label: "Sitting" },
  { value: "standing", label: "Standing" },
  { value: "lying", label: "Lying" },
];

interface BloodPressureFormErrors {
  systolic?: string;
  diastolic?: string;
  occurredAt?: string;
}

export function BloodPressureForm() {
  const navigate = useNavigate();
  const knownSources = useMeasurementSources();

  const [systolic, setSystolic] = useState("");
  const [diastolic, setDiastolic] = useState("");
  const [pulse, setPulse] = useState("");
  const [source, setSource] = useState("");
  const [arm, setArm] = useState("");
  const [position, setPosition] = useState("");
  const [occurredAt, setOccurredAt] = useState(toDateTimeLocalString(new Date()));
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<BloodPressureFormErrors>({});
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const nextErrors: BloodPressureFormErrors = {};
    const systolicValue = Number.parseInt(systolic, 10);
    const diastolicValue = Number.parseInt(diastolic, 10);
    const pulseValue = pulse ? Number.parseInt(pulse, 10) : undefined;
    const occurredAtTimestamp = new Date(occurredAt).getTime();

    if (!Number.isFinite(systolicValue) || systolicValue <= 0) {
      nextErrors.systolic = "Enter a valid systolic value.";
    }
    if (!Number.isFinite(diastolicValue) || diastolicValue <= 0) {
      nextErrors.diastolic = "Enter a valid diastolic value.";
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
      const normalizedSource = normalizeSourceInput(source);
      const pulseReading =
        typeof pulseValue === "number" && Number.isFinite(pulseValue) && pulseValue > 0
          ? pulseValue
          : undefined;
      const heartRateEntry =
        pulseReading !== undefined
          ? await createEntry({
              type: "heart-rate",
              occurredAt: occurredAtTimestamp,
              data: {
                bpm: pulseReading,
                source: normalizedSource,
              },
            })
          : undefined;

      await createEntry({
        type: "blood-pressure",
        occurredAt: occurredAtTimestamp,
        data: {
          systolic: systolicValue,
          diastolic: diastolicValue,
          pulse: pulseReading,
          pulseEntryId: heartRateEntry?.id,
          source: normalizedSource,
          arm: isBloodPressureArm(arm) ? arm : undefined,
          position: isBloodPressurePosition(position) ? position : undefined,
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
        label="Systolic (mmHg)"
        type="number"
        value={systolic}
        onChange={(value) => {
          setSystolic(value);
          setErrors((current) => ({ ...current, systolic: undefined }));
        }}
        min={1}
        step={1}
        error={errors.systolic}
      />

      <Input
        label="Diastolic (mmHg)"
        type="number"
        value={diastolic}
        onChange={(value) => {
          setDiastolic(value);
          setErrors((current) => ({ ...current, diastolic: undefined }));
        }}
        min={1}
        step={1}
        error={errors.diastolic}
      />

      <Input
        label="Pulse (optional, bpm)"
        type="number"
        value={pulse}
        onChange={setPulse}
        min={1}
        step={1}
      />

      <Select
        label="Arm (optional)"
        value={arm}
        onChange={setArm}
        options={ARM_OPTIONS}
        placeholder="Select arm"
      />

      <Select
        label="Position (optional)"
        value={position}
        onChange={setPosition}
        options={POSITION_OPTIONS}
        placeholder="Select position"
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

      <Input
        label="Source (optional)"
        value={source}
        onChange={setSource}
        placeholder="Cuff or device"
        suggestions={knownSources}
        autoComplete="off"
      />

      <div className={styles.notesField}>
        <label className={styles.notesLabel} htmlFor="blood-pressure-notes">
          Notes (optional)
        </label>
        <textarea
          id="blood-pressure-notes"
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

function isBloodPressureArm(value: string): value is BloodPressureArm {
  return ARM_OPTIONS.some((option) => option.value === value);
}

function isBloodPressurePosition(value: string): value is BloodPressurePosition {
  return POSITION_OPTIONS.some((option) => option.value === value);
}
