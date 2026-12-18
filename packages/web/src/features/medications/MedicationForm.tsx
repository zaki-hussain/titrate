import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Button,
  Field,
  Input,
  Select,
  type SelectOptionGroup,
  Switch,
  Textarea,
} from "@/components/ui";
import { getAllDrugs } from "@/data/drug-library";
import { useActiveRegimen, useCustomDrugs } from "@/db/hooks";
import {
  formatMoleculeLabel,
  formatReleaseTypeShort,
  logDose,
} from "@/features/medications/medication";
import type { Drug } from "@/types/metrics";
import { fromDateTimeLocalValue, toDateTimeLocalValue } from "@/utils/time";
import styles from "./MedicationForm.module.css";

interface FormErrors {
  drugId?: string;
  dose?: string;
  occurredAt?: string;
}

/**
 * Logs a single dose, pre-filled from the current medication.
 *
 * The one-tap button on the dashboard covers the normal case; this form is for
 * the exceptions — a dose taken earlier, a half dose, a one-off of something
 * else — so every field stays editable.
 */
export function MedicationForm() {
  const navigate = useNavigate();
  const regimen = useActiveRegimen();
  const customDrugs = useCustomDrugs();
  const allDrugs = useMemo(() => getAllDrugs(customDrugs), [customDrugs]);

  const [drugId, setDrugId] = useState("");
  const [dose, setDose] = useState("");
  const [occurredAt, setOccurredAt] = useState(() =>
    toDateTimeLocalValue(new Date()),
  );
  const [withFood, setWithFood] = useState(false);
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSaving, setIsSaving] = useState(false);
  const [hasEdited, setHasEdited] = useState(false);

  // Seed from the current regimen once it loads, unless the user has started
  // filling the form in themselves.
  useEffect(() => {
    if (!regimen || hasEdited) {
      return;
    }
    setDrugId(regimen.drugId);
    setDose(String(regimen.doseMg));
    setWithFood(regimen.withFood);
  }, [hasEdited, regimen]);

  const selectedDrug = allDrugs.find((drug) => drug.id === drugId);
  const drugGroups = useMemo<SelectOptionGroup[]>(
    () => buildDrugGroups(allDrugs),
    [allDrugs],
  );

  const handleSave = async () => {
    const nextErrors: FormErrors = {};
    if (!selectedDrug) {
      nextErrors.drugId = "Choose a medication.";
    }

    const parsedDose = Number.parseFloat(dose);
    if (!Number.isFinite(parsedDose) || parsedDose <= 0) {
      nextErrors.dose = "Enter a dose above zero.";
    }

    const timestamp = fromDateTimeLocalValue(occurredAt);
    if (timestamp === undefined) {
      nextErrors.occurredAt = "Enter a valid date and time.";
    }

    setErrors(nextErrors);
    if (!selectedDrug || timestamp === undefined || Object.keys(nextErrors).length > 0) {
      return;
    }

    try {
      setIsSaving(true);
      await logDose({
        drug: selectedDrug,
        doseMg: parsedDose,
        occurredAt: timestamp,
        withFood,
        notes,
      });
      navigate("/");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        void handleSave();
      }}
    >
      <Select
        label="Medication"
        value={drugId}
        onChange={(value) => {
          setHasEdited(true);
          setDrugId(value);
          setDose("");
          setErrors((current) => ({ ...current, drugId: undefined }));
        }}
        groups={drugGroups}
        placeholder="Choose a medication"
        error={errors.drugId}
      />

      <Field label="Dose" hint="mg" error={errors.dose}>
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
                  setHasEdited(true);
                  setDose(String(value));
                  setErrors((current) => ({ ...current, dose: undefined }));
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
            setHasEdited(true);
            setDose(event.target.value);
            setErrors((current) => ({ ...current, dose: undefined }));
          }}
          aria-label="Dose in milligrams"
        />
      </Field>

      <Input
        label="Taken at"
        type="datetime-local"
        value={occurredAt}
        onChange={(value) => {
          setHasEdited(true);
          setOccurredAt(value);
          setErrors((current) => ({ ...current, occurredAt: undefined }));
        }}
        error={errors.occurredAt}
      />

      <Switch
        label="Taken with food"
        checked={withFood}
        onChange={(value) => {
          setHasEdited(true);
          setWithFood(value);
        }}
      />

      <Textarea
        label="Notes"
        hint="optional"
        value={notes}
        onChange={setNotes}
        rows={2}
      />

      <Button type="submit" size="lg" fullWidth disabled={isSaving}>
        {isSaving ? "Saving…" : "Log dose"}
      </Button>
    </form>
  );
}

function buildDrugGroups(drugs: Drug[]): SelectOptionGroup[] {
  const groups = new Map<string, Drug[]>();

  for (const drug of drugs) {
    const list = groups.get(drug.molecule) ?? [];
    list.push(drug);
    groups.set(drug.molecule, list);
  }

  return [...groups.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([molecule, moleculeDrugs]) => ({
      label: formatMoleculeLabel(molecule),
      options: moleculeDrugs
        .sort((left, right) => left.name.localeCompare(right.name))
        .map((drug) => ({
          value: drug.id,
          label: `${drug.name} (${formatReleaseTypeShort(drug.releaseType)})`,
        })),
    }));
}
