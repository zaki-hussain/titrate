import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/Button/Button";
import { Input } from "@/components/Input/Input";
import { Select, type SelectOption } from "@/components/Select/Select";
import { getAllDrugs } from "@/data/drug-library";
import { db } from "@/db/database";
import { useCustomDrugs, useSetting } from "@/db/hooks";
import { createEntry, setSetting } from "@/db/operations";
import { computeReferencePeak, type DoseEvent } from "@/features/pharmacokinetics/pkEngine";
import type { Drug, Molecule } from "@/types/metrics";
import styles from "@/features/medications/MedicationForm.module.css";

const LAST_MEDICATION_KEY = "lastMedication";
const DEFAULT_DOSE_UNIT = "mg";

interface LastMedicationSelection {
  molecule: Molecule;
  drugId: string;
  dose: number;
  withFood: boolean;
}

interface MedicationFormErrors {
  molecule?: string;
  drugId?: string;
  dose?: string;
  occurredAt?: string;
}

export function MedicationForm() {
  const navigate = useNavigate();
  const customDrugs = useCustomDrugs();
  const allDrugs = useMemo(() => getAllDrugs(customDrugs), [customDrugs]);
  const lastMedication = useSetting<LastMedicationSelection>(LAST_MEDICATION_KEY)?.value;

  const [selectedMolecule, setSelectedMolecule] = useState<Molecule | "">("");
  const [selectedDrugId, setSelectedDrugId] = useState("");
  const [dose, setDose] = useState("");
  const [occurredAt, setOccurredAt] = useState(toDateTimeLocalString(new Date()));
  const [notes, setNotes] = useState("");
  const [withFood, setWithFood] = useState(false);
  const [errors, setErrors] = useState<MedicationFormErrors>({});
  const [isSaving, setIsSaving] = useState(false);
  const hasHydratedLastMedication = useRef(false);
  const hasUserInteracted = useRef(false);

  useEffect(() => {
    if (hasHydratedLastMedication.current || hasUserInteracted.current || !lastMedication) {
      return;
    }

    const linkedDrug = allDrugs.find((drug) => drug.id === lastMedication.drugId);
    if (!linkedDrug) {
      hasHydratedLastMedication.current = true;
      return;
    }

    setSelectedMolecule(lastMedication.molecule);
    setSelectedDrugId(lastMedication.drugId);
    setDose(String(lastMedication.dose));
    setWithFood(lastMedication.withFood);
    hasHydratedLastMedication.current = true;
  }, [allDrugs, lastMedication]);

  const drugOptions = useMemo<SelectOption[]>(() => {
    if (!selectedMolecule) {
      return [];
    }

    return allDrugs
      .filter((drug) => drug.molecule === selectedMolecule)
      .sort((left, right) => left.name.localeCompare(right.name))
      .map((drug) => ({
        value: drug.id,
        label: `${drug.name}${drug.isCustom ? " (custom)" : ""}`,
      }));
  }, [allDrugs, selectedMolecule]);

  const moleculeOptions = useMemo<SelectOption[]>(
    () =>
      Array.from(new Set(allDrugs.map((drug) => drug.molecule)))
        .sort((left, right) => left.localeCompare(right))
        .map((molecule) => ({
          value: molecule,
          label: formatMoleculeLabel(molecule),
        })),
    [allDrugs],
  );

  const selectedDrug = useMemo(
    () => allDrugs.find((drug) => drug.id === selectedDrugId),
    [allDrugs, selectedDrugId],
  );

  const availableDoseOptions = useMemo<SelectOption[]>(
    () =>
      (selectedDrug?.availableDoses ?? [])
        .slice()
        .sort((left, right) => left - right)
        .map((value) => ({ value: String(value), label: `${value} ${DEFAULT_DOSE_UNIT}` })),
    [selectedDrug],
  );

  useEffect(() => {
    if (!selectedDrug) {
      setWithFood(false);
      return;
    }

    setWithFood(shouldDefaultWithFood(selectedDrug));
  }, [selectedDrug]);

  const handleMoleculeChange = (value: string) => {
    hasUserInteracted.current = true;
    setSelectedMolecule(value as Molecule);
    setSelectedDrugId("");
    setDose("");
    setErrors((current) => ({ ...current, molecule: undefined, drugId: undefined, dose: undefined }));
  };

  const handleDrugChange = (value: string) => {
    hasUserInteracted.current = true;
    setSelectedDrugId(value);
    setDose("");
    setErrors((current) => ({ ...current, drugId: undefined, dose: undefined }));
  };

  const handleSave = async () => {
    const nextErrors: MedicationFormErrors = {};
    if (!selectedMolecule) {
      nextErrors.molecule = "Select a molecule.";
    }
    if (!selectedDrugId) {
      nextErrors.drugId = "Select a drug profile.";
    }

    const parsedDose = Number.parseFloat(dose);
    if (!Number.isFinite(parsedDose) || parsedDose <= 0) {
      nextErrors.dose = "Enter a valid dose.";
    }

    const occurredAtTimestamp = new Date(occurredAt).getTime();
    if (!Number.isFinite(occurredAtTimestamp)) {
      nextErrors.occurredAt = "Enter a valid date and time.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    if (!selectedDrug || !Number.isFinite(parsedDose) || !Number.isFinite(occurredAtTimestamp)) {
      return;
    }

    try {
      setIsSaving(true);
      const doseEvent: DoseEvent = {
        time: occurredAtTimestamp,
        doseMg: parsedDose,
        withFood,
      };
      const referencePeak = await computeLinkedReferencePeak(selectedDrug, doseEvent);

      await createEntry({
        type: "medication",
        occurredAt: occurredAtTimestamp,
        data: {
          drugName: formatMoleculeLabel(selectedDrug.molecule),
          brand: selectedDrug.name,
          dose: parsedDose,
          doseUnit: DEFAULT_DOSE_UNIT,
          drugId: selectedDrug.id,
          withFood,
          referencePeak,
          notes: notes.trim() || undefined,
        },
      });

      await setSetting<LastMedicationSelection>(LAST_MEDICATION_KEY, {
        molecule: selectedDrug.molecule,
        drugId: selectedDrug.id,
        dose: parsedDose,
        withFood,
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
        label="Molecule"
        value={selectedMolecule}
        onChange={handleMoleculeChange}
        options={moleculeOptions}
        placeholder="Select molecule"
        error={errors.molecule}
      />

      <Select
        label="Drug profile"
        value={selectedDrugId}
        onChange={handleDrugChange}
        options={drugOptions}
        placeholder={selectedMolecule ? "Select drug profile" : "Select molecule first"}
        error={errors.drugId}
        disabled={!selectedMolecule}
      />

      <div className={styles.inlineGrid}>
        <Select
          label="Dose presets"
          value={availableDoseOptions.some((option) => option.value === dose) ? dose : ""}
          onChange={setDose}
          options={availableDoseOptions}
          placeholder={selectedDrug ? "Select available dose" : "Select drug profile first"}
          disabled={!selectedDrug}
        />
        <Input
          label="Dose (mg)"
          type="number"
          value={dose}
          onChange={(value) => {
            setDose(value);
            setErrors((current) => ({ ...current, dose: undefined }));
          }}
          min={0}
          step={0.01}
          error={errors.dose}
        />
      </div>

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

      <label className={styles.checkboxRow}>
        <input
          type="checkbox"
          checked={withFood}
          onChange={(event) => setWithFood(event.target.checked)}
          className={styles.checkboxInput}
        />
        <span className={styles.checkboxLabel}>Taken with food</span>
      </label>
      <p className={styles.helperText}>
        {selectedDrug?.id === "medikinet_xl"
          ? "Defaults to on for Medikinet XL because its intended profile requires food."
          : "Toggle if this dose was taken with food so PK modelling can adjust absorption."}
      </p>

      <div className={styles.notesField}>
        <label className={styles.notesLabel} htmlFor="medication-notes">
          Notes (optional)
        </label>
        <textarea
          id="medication-notes"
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

function formatMoleculeLabel(molecule: string): string {
  return molecule
    .split("_")
    .map((part) => `${part.slice(0, 1).toUpperCase()}${part.slice(1)}`)
    .join(" ");
}

function toDateTimeLocalString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

function shouldDefaultWithFood(drug?: Drug): boolean {
  return drug?.id === "medikinet_xl";
}

async function computeLinkedReferencePeak(
  linkedDrug: Drug,
  doseEvent: DoseEvent,
): Promise<number | undefined> {
  const existingEntries = await db.entries.where("type").equals("medication").toArray();
  const existingDoses = existingEntries
    .filter((entry) => !entry.deletedAt)
    .map((entry) => toLinkedDoseEvent(entry.data, entry.occurredAt, linkedDrug.id))
    .filter((event): event is DoseEvent => Boolean(event));
  return computeReferencePeak([...existingDoses, doseEvent], linkedDrug, doseEvent.time);
}

function toLinkedDoseEvent(
  rawData: Record<string, unknown>,
  occurredAt: number,
  linkedDrugId: string,
): DoseEvent | undefined {
  if (rawData.drugId !== linkedDrugId) {
    return undefined;
  }

  const rawDose = rawData.dose;
  const doseMg =
    typeof rawDose === "number"
      ? rawDose
      : typeof rawDose === "string"
        ? Number.parseFloat(rawDose)
        : NaN;

  if (!Number.isFinite(doseMg) || doseMg <= 0 || !Number.isFinite(occurredAt)) {
    return undefined;
  }

  return {
    time: occurredAt,
    doseMg,
    withFood: rawData.withFood === true,
  };
}
