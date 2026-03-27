import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/Button/Button";
import { Input } from "@/components/Input/Input";
import { Select, type SelectOption } from "@/components/Select/Select";
import {
  useMedCatalogBrands,
  useMedCatalogDosages,
  useMedCatalogTypes,
  useSetting,
} from "@/db/hooks";
import {
  createEntry,
  createMedBrand,
  createMedDosage,
  createMedType,
  setSetting,
} from "@/db/operations";
import type { MedicationDoseUnit, MedicationRoute } from "@/types/metrics";
import type { LastMedicationSetting } from "@/types/settings";
import styles from "@/features/medications/MedicationForm.module.css";

const LAST_MEDICATION_KEY = "lastMedication";

const ROUTE_OPTIONS: Array<SelectOption & { value: MedicationRoute }> = [
  { value: "oral", label: "Oral" },
  { value: "sublingual", label: "Sublingual" },
  { value: "topical", label: "Topical" },
  { value: "inhaled", label: "Inhaled" },
  { value: "injection", label: "Injection" },
  { value: "other", label: "Other" },
];

const DOSE_UNIT_OPTIONS: Array<SelectOption & { value: MedicationDoseUnit }> = [
  { value: "mg", label: "mg" },
  { value: "mcg", label: "mcg" },
  { value: "g", label: "g" },
  { value: "mL", label: "mL" },
  { value: "IU", label: "IU" },
  { value: "units", label: "units" },
  { value: "tablets", label: "tablets" },
  { value: "capsules", label: "capsules" },
  { value: "puffs", label: "puffs" },
  { value: "drops", label: "drops" },
  { value: "patches", label: "patches" },
];

interface MedicationFormErrors {
  typeId?: string;
  brandId?: string;
  dosageId?: string;
  occurredAt?: string;
}

export function MedicationForm() {
  const navigate = useNavigate();
  const types = useMedCatalogTypes();
  const lastMedication = useSetting<LastMedicationSetting>(LAST_MEDICATION_KEY);

  const [selectedTypeId, setSelectedTypeId] = useState("");
  const [selectedBrandId, setSelectedBrandId] = useState("");
  const [selectedDosageId, setSelectedDosageId] = useState("");
  const [route, setRoute] = useState<MedicationRoute>("oral");
  const [occurredAt, setOccurredAt] = useState(toDateTimeLocalString(new Date()));
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<MedicationFormErrors>({});
  const [isSaving, setIsSaving] = useState(false);

  const [isAddingType, setIsAddingType] = useState(false);
  const [newTypeName, setNewTypeName] = useState("");
  const [isAddingBrand, setIsAddingBrand] = useState(false);
  const [newBrandName, setNewBrandName] = useState("");
  const [isAddingDosage, setIsAddingDosage] = useState(false);
  const [newDose, setNewDose] = useState("");
  const [newDoseUnit, setNewDoseUnit] = useState<MedicationDoseUnit>("mg");

  const brands = useMedCatalogBrands(selectedTypeId || undefined);
  const dosages = useMedCatalogDosages(selectedBrandId || undefined);

  useEffect(() => {
    const savedSelection = lastMedication?.value;
    if (!savedSelection || selectedTypeId) {
      return;
    }

    if (types.some((type) => type.id === savedSelection.typeId)) {
      setSelectedTypeId(savedSelection.typeId);
      setSelectedBrandId(savedSelection.brandId);
      setSelectedDosageId(savedSelection.dosageId);
    }
  }, [lastMedication, selectedTypeId, types]);

  useEffect(() => {
    if (!selectedBrandId) {
      setSelectedDosageId("");
      return;
    }

    if (dosages.some((dosage) => dosage.id === selectedDosageId)) {
      return;
    }

    setSelectedDosageId("");
  }, [dosages, selectedBrandId, selectedDosageId]);

  const typeOptions: SelectOption[] = types.map((type) => ({
    value: type.id,
    label: type.name,
  }));

  const brandOptions: SelectOption[] = brands.map((brand) => ({
    value: brand.id,
    label: brand.name,
  }));

  const dosageOptions: SelectOption[] = dosages.map((dosage) => ({
    value: dosage.id,
    label: `${dosage.dose} ${dosage.unit}`,
  }));

  const selectedType = useMemo(
    () => types.find((type) => type.id === selectedTypeId),
    [selectedTypeId, types],
  );
  const selectedBrand = useMemo(
    () => brands.find((brand) => brand.id === selectedBrandId),
    [brands, selectedBrandId],
  );
  const selectedDosage = useMemo(
    () => dosages.find((dosage) => dosage.id === selectedDosageId),
    [dosages, selectedDosageId],
  );

  const handleTypeChange = (typeId: string) => {
    setSelectedTypeId(typeId);
    setSelectedBrandId("");
    setSelectedDosageId("");
    setErrors((current) => ({ ...current, typeId: undefined }));
  };

  const handleBrandChange = (brandId: string) => {
    setSelectedBrandId(brandId);
    setSelectedDosageId("");
    setErrors((current) => ({ ...current, brandId: undefined }));
  };

  const handleDosageChange = (dosageId: string) => {
    setSelectedDosageId(dosageId);
    setErrors((current) => ({ ...current, dosageId: undefined }));
  };

  const handleAddType = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = newTypeName.trim();
    if (!name) {
      return;
    }

    const createdType = await createMedType(name);
    setSelectedTypeId(createdType.id);
    setSelectedBrandId("");
    setSelectedDosageId("");
    setNewTypeName("");
    setIsAddingType(false);
  };

  const handleAddBrand = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedTypeId) {
      return;
    }

    const name = newBrandName.trim();
    if (!name) {
      return;
    }

    const createdBrand = await createMedBrand(selectedTypeId, name);
    setSelectedBrandId(createdBrand.id);
    setSelectedDosageId("");
    setNewBrandName("");
    setIsAddingBrand(false);
  };

  const handleAddDosage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedBrandId) {
      return;
    }

    const dose = Number.parseFloat(newDose);
    if (!Number.isFinite(dose) || dose <= 0) {
      return;
    }

    const createdDosage = await createMedDosage(selectedBrandId, dose, newDoseUnit);
    setSelectedDosageId(createdDosage.id);
    setNewDose("");
    setNewDoseUnit("mg");
    setIsAddingDosage(false);
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const nextErrors: MedicationFormErrors = {};
    if (!selectedTypeId) {
      nextErrors.typeId = "Select a medication type.";
    }
    if (!selectedBrandId) {
      nextErrors.brandId = "Select a brand.";
    }
    if (!selectedDosageId) {
      nextErrors.dosageId = "Select a dosage.";
    }

    const occurredAtTimestamp = new Date(occurredAt).getTime();
    if (!Number.isFinite(occurredAtTimestamp)) {
      nextErrors.occurredAt = "Enter a valid date and time.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    if (!selectedType || !selectedBrand || !selectedDosage) {
      return;
    }

    try {
      setIsSaving(true);
      await createEntry({
        type: "medication",
        occurredAt: occurredAtTimestamp,
        data: {
          medicationType: selectedType.name,
          brand: selectedBrand.name,
          dose: selectedDosage.dose,
          doseUnit: selectedDosage.unit,
          route,
          notes: notes.trim() || undefined,
        },
      });

      await setSetting<LastMedicationSetting>(LAST_MEDICATION_KEY, {
        typeId: selectedTypeId,
        brandId: selectedBrandId,
        dosageId: selectedDosageId,
      });

      navigate("/");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={(event) => void handleSave(event)}>
      <Select
        label="Type"
        value={selectedTypeId}
        onChange={handleTypeChange}
        options={typeOptions}
        placeholder="Select medication type"
        error={errors.typeId}
        onAddNew={() => setIsAddingType(true)}
      />
      {isAddingType ? (
        <InlineAddType
          value={newTypeName}
          onChange={setNewTypeName}
          onSubmit={handleAddType}
          onCancel={() => {
            setIsAddingType(false);
            setNewTypeName("");
          }}
        />
      ) : null}

      <Select
        label="Brand"
        value={selectedBrandId}
        onChange={handleBrandChange}
        options={brandOptions}
        placeholder={selectedTypeId ? "Select brand" : "Select type first"}
        error={errors.brandId}
        disabled={!selectedTypeId}
        onAddNew={selectedTypeId ? () => setIsAddingBrand(true) : undefined}
      />
      {isAddingBrand ? (
        <InlineAddBrand
          value={newBrandName}
          onChange={setNewBrandName}
          onSubmit={handleAddBrand}
          onCancel={() => {
            setIsAddingBrand(false);
            setNewBrandName("");
          }}
        />
      ) : null}

      <Select
        label="Dosage"
        value={selectedDosageId}
        onChange={handleDosageChange}
        options={dosageOptions}
        placeholder={selectedBrandId ? "Select dosage" : "Select brand first"}
        error={errors.dosageId}
        disabled={!selectedBrandId}
        onAddNew={selectedBrandId ? () => setIsAddingDosage(true) : undefined}
      />
      {isAddingDosage ? (
        <InlineAddDosage
          dose={newDose}
          doseUnit={newDoseUnit}
          onDoseChange={setNewDose}
          onDoseUnitChange={setNewDoseUnit}
          onSubmit={handleAddDosage}
          onCancel={() => {
            setIsAddingDosage(false);
            setNewDose("");
            setNewDoseUnit("mg");
          }}
        />
      ) : null}

      <Select
        label="Route"
        value={route}
        onChange={(value) => {
          if (isMedicationRoute(value)) {
            setRoute(value);
          }
        }}
        options={ROUTE_OPTIONS}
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

interface InlineAddTypeProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  onCancel: () => void;
}

function InlineAddType({ value, onChange, onSubmit, onCancel }: InlineAddTypeProps) {
  return (
    <form className={styles.inlineAddForm} onSubmit={(event) => void onSubmit(event)}>
      <Input label="New type" value={value} onChange={onChange} />
      <div className={styles.inlineActions}>
        <Button type="submit">Add type</Button>
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

interface InlineAddBrandProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  onCancel: () => void;
}

function InlineAddBrand({ value, onChange, onSubmit, onCancel }: InlineAddBrandProps) {
  return (
    <form className={styles.inlineAddForm} onSubmit={(event) => void onSubmit(event)}>
      <Input label="New brand" value={value} onChange={onChange} />
      <div className={styles.inlineActions}>
        <Button type="submit">Add brand</Button>
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

interface InlineAddDosageProps {
  dose: string;
  doseUnit: MedicationDoseUnit;
  onDoseChange: (dose: string) => void;
  onDoseUnitChange: (unit: MedicationDoseUnit) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  onCancel: () => void;
}

function InlineAddDosage({
  dose,
  doseUnit,
  onDoseChange,
  onDoseUnitChange,
  onSubmit,
  onCancel,
}: InlineAddDosageProps) {
  return (
    <form className={styles.inlineAddForm} onSubmit={(event) => void onSubmit(event)}>
      <div className={styles.inlineGrid}>
        <Input label="Dose" type="number" value={dose} onChange={onDoseChange} min={0} step={0.01} />
        <Select
          label="Unit"
          value={doseUnit}
          onChange={(value) => {
            if (isMedicationDoseUnit(value)) {
              onDoseUnitChange(value);
            }
          }}
          options={DOSE_UNIT_OPTIONS}
        />
      </div>
      <div className={styles.inlineActions}>
        <Button type="submit">Add dosage</Button>
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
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

function isMedicationRoute(value: string): value is MedicationRoute {
  return ROUTE_OPTIONS.some((option) => option.value === value);
}

function isMedicationDoseUnit(value: string): value is MedicationDoseUnit {
  return DOSE_UNIT_OPTIONS.some((option) => option.value === value);
}
