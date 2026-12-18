import { useEffect, useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import { getAllDrugs } from "@/data/drug-library";
import { useCustomDrugs } from "@/db/hooks";
import {
  Button,
  Field,
  FieldRow,
  IconButton,
  Input,
  Select,
  type SelectOptionGroup,
  Switch,
  Textarea,
} from "@/components/ui";
import {
  formatMoleculeLabel,
  formatReleaseTypeShort,
  isScheduleTime,
  sortScheduleTimes,
} from "@/features/medications/medication";
import type { Drug, Regimen } from "@/types/metrics";
import styles from "./RegimenForm.module.css";

export interface RegimenFormValue {
  drugId: string;
  doseMg: number;
  scheduleTimes: string[];
  withFood: boolean;
  startedAt: number;
  notes?: string;
}

interface RegimenFormProps {
  /** Pre-fills the form, for editing an existing regimen. */
  initial?: Regimen;
  submitLabel: string;
  onSubmit: (value: RegimenFormValue) => Promise<void> | void;
  onCancel?: () => void;
}

interface FormErrors {
  drugId?: string;
  doseMg?: string;
  startedAt?: string;
}

/**
 * A course starting today begins now, not at midnight.
 *
 * The field holds a date, so taking it literally would backdate the start to
 * 00:00. Switching dose mid-morning would then close the old course before any
 * of the day's doses, leaving it zero minutes long and handing its doses to
 * the new one. A past date keeps midnight, which is the best it can mean.
 */
function resolveStartTimestamp(value: string): number | undefined {
  const midnight = fromDateInputValue(value);
  if (midnight === undefined) {
    return undefined;
  }
  const now = Date.now();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  return midnight === startOfToday.getTime() ? now : midnight;
}

export function RegimenForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: RegimenFormProps) {
  const customDrugs = useCustomDrugs();
  const allDrugs = useMemo(() => getAllDrugs(customDrugs), [customDrugs]);

  const [drugId, setDrugId] = useState(initial?.drugId ?? "");
  const [dose, setDose] = useState(
    initial ? String(initial.doseMg) : "",
  );
  const [scheduleTimes, setScheduleTimes] = useState<string[]>(
    initial?.scheduleTimes ?? ["08:00"],
  );
  const [withFood, setWithFood] = useState(initial?.withFood ?? false);
  const [startedAt, setStartedAt] = useState(
    toDateInputValue(initial ? new Date(initial.startedAt) : new Date()),
  );
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSaving, setIsSaving] = useState(false);

  const selectedDrug = allDrugs.find((drug) => drug.id === drugId);

  // Formulations like Medikinet XL only hit their intended profile with food,
  // so seed the switch from the profile when the drug changes.
  useEffect(() => {
    if (!selectedDrug || initial) {
      return;
    }
    setWithFood(selectedDrug.foodEffect.tLagShiftHr > 0 && selectedDrug.id === "medikinet_xl");
  }, [initial, selectedDrug]);

  const drugGroups = useMemo<SelectOptionGroup[]>(
    () => buildDrugGroups(allDrugs),
    [allDrugs],
  );

  const handleSubmit = async () => {
    const nextErrors: FormErrors = {};
    if (!drugId) {
      nextErrors.drugId = "Choose a medication.";
    }

    const parsedDose = Number.parseFloat(dose);
    if (!Number.isFinite(parsedDose) || parsedDose <= 0) {
      nextErrors.doseMg = "Enter a dose above zero.";
    }

    const startTimestamp = resolveStartTimestamp(startedAt);
    if (startTimestamp === undefined) {
      nextErrors.startedAt = "Enter a valid date.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || startTimestamp === undefined) {
      return;
    }

    try {
      setIsSaving(true);
      await onSubmit({
        drugId,
        doseMg: parsedDose,
        scheduleTimes: sortScheduleTimes(scheduleTimes),
        withFood,
        startedAt: startTimestamp,
        notes: notes.trim() || undefined,
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        void handleSubmit();
      }}
    >
      <Select
        label="Medication"
        value={drugId}
        onChange={(value) => {
          setDrugId(value);
          setDose("");
          setErrors((current) => ({ ...current, drugId: undefined }));
        }}
        groups={drugGroups}
        placeholder="Choose a medication"
        error={errors.drugId}
      />

      <Field
        label="Dose"
        hint="mg"
        error={errors.doseMg}
        className={styles.doseField}
      >
        {selectedDrug && selectedDrug.availableDoses.length > 0 ? (
          <div className={styles.doseChips} role="group" aria-label="Dose strengths">
            {selectedDrug.availableDoses.map((value) => (
              <button
                key={value}
                type="button"
                className={`${styles.doseChip} ${
                  Number.parseFloat(dose) === value ? styles.doseChipActive : ""
                }`}
                onClick={() => {
                  setDose(String(value));
                  setErrors((current) => ({ ...current, doseMg: undefined }));
                }}
              >
                {value}
              </button>
            ))}
          </div>
        ) : null}
        <input
          className={styles.doseInput}
          type="number"
          inputMode="decimal"
          min={0}
          step="any"
          value={dose}
          placeholder={selectedDrug ? "Or type a dose" : "Choose a medication first"}
          disabled={!selectedDrug}
          onChange={(event) => {
            setDose(event.target.value);
            setErrors((current) => ({ ...current, doseMg: undefined }));
          }}
          aria-label="Dose in milligrams"
        />
      </Field>

      <Field label="Dose times" hint={scheduleTimes.length === 0 ? "as needed" : undefined}>
        <div className={styles.schedule}>
          {scheduleTimes.map((time, index) => (
            <div key={`${index}-${time}`} className={styles.scheduleRow}>
              <input
                className={styles.timeInput}
                type="time"
                value={time}
                onChange={(event) =>
                  setScheduleTimes((current) =>
                    current.map((item, itemIndex) =>
                      itemIndex === index ? event.target.value : item,
                    ),
                  )
                }
                aria-label={`Dose time ${index + 1}`}
              />
              <IconButton
                label={`Remove dose time ${index + 1}`}
                size="sm"
                onClick={() =>
                  setScheduleTimes((current) =>
                    current.filter((_, itemIndex) => itemIndex !== index),
                  )
                }
              >
                <X size={16} aria-hidden="true" />
              </IconButton>
            </div>
          ))}
          <Button
            variant="secondary"
            size="sm"
            icon={<Plus size={16} />}
            onClick={() =>
              setScheduleTimes((current) => [
                ...current,
                suggestNextTime(current),
              ])
            }
          >
            Add time
          </Button>
        </div>
      </Field>

      <Switch
        label="Usually taken with food"
        checked={withFood}
        onChange={setWithFood}
      />

      <FieldRow>
        <Input
          label="Started"
          type="date"
          value={startedAt}
          onChange={(value) => {
            setStartedAt(value);
            setErrors((current) => ({ ...current, startedAt: undefined }));
          }}
          error={errors.startedAt}
        />
      </FieldRow>

      <Textarea
        label="Notes"
        hint="optional"
        value={notes}
        onChange={setNotes}
        placeholder="Why this change, how it's going"
        rows={2}
      />

      <div className={styles.actions}>
        {onCancel ? (
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
        <Button type="submit" disabled={isSaving}>
          {isSaving ? "Saving…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}

function buildDrugGroups(drugs: Drug[]): SelectOptionGroup[] {
  const byMolecule = new Map<string, Drug[]>();

  for (const drug of drugs) {
    const list = byMolecule.get(drug.molecule) ?? [];
    list.push(drug);
    byMolecule.set(drug.molecule, list);
  }

  return [...byMolecule.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([molecule, moleculeDrugs]) => ({
      label: formatMoleculeLabel(molecule),
      options: moleculeDrugs
        .sort((left, right) => left.name.localeCompare(right.name))
        .map((drug) => ({
          value: drug.id,
          label: `${drug.name} · ${formatReleaseTypeShort(drug.releaseType)}${
            drug.isCustom ? " · custom" : ""
          }`,
        })),
    }));
}

/** Suggests a time four hours after the latest, which suits split dosing. */
function suggestNextTime(times: string[]): string {
  const sorted = sortScheduleTimes(times);
  const last = sorted[sorted.length - 1];
  if (!last || !isScheduleTime(last)) {
    return "08:00";
  }

  const [hours, minutes] = last.split(":").map((part) => Number.parseInt(part, 10));
  const nextHour = Math.min(23, (hours ?? 8) + 4);
  return `${String(nextHour).padStart(2, "0")}:${String(minutes ?? 0).padStart(2, "0")}`;
}

function toDateInputValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function fromDateInputValue(value: string): number | undefined {
  const [year, month, day] = value.split("-").map((part) => Number.parseInt(part, 10));
  if (!year || !month || !day) {
    return undefined;
  }
  const timestamp = new Date(year, month - 1, day).getTime();
  return Number.isFinite(timestamp) ? timestamp : undefined;
}
