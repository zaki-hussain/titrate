import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/Button/Button";
import { Input } from "@/components/Input/Input";
import { Select, type SelectOption } from "@/components/Select/Select";
import { DRUG_LIBRARY, getDrugById } from "@/data/drug-library";
import { db } from "@/db/database";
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
  getSetting,
  setSetting,
} from "@/db/operations";
import { computeReferencePeak, type DoseEvent } from "@/features/pharmacokinetics/pkEngine";
import type { Drug } from "@/types/metrics";
import type { LastMedicationSetting } from "@/types/settings";
import styles from "@/features/medications/MedicationForm.module.css";

const LAST_MEDICATION_KEY = "lastMedication";
const MED_TYPE_DRUG_LINKS_KEY = "medTypeDrugLinks";
const EMPTY_DRUG_LINKS: Record<string, string> = {};

interface MedicationFormErrors {
  drugNameId?: string;
  brandId?: string;
  dosageId?: string;
  occurredAt?: string;
}

export function MedicationForm() {
  const navigate = useNavigate();
  const types = useMedCatalogTypes();
  const lastMedication = useSetting<LastMedicationSetting>(LAST_MEDICATION_KEY);
  const medTypeDrugLinksSetting = useSetting<Record<string, string>>(
    MED_TYPE_DRUG_LINKS_KEY,
  );
  const medTypeDrugLinks = useMemo(
    () => medTypeDrugLinksSetting?.value ?? EMPTY_DRUG_LINKS,
    [medTypeDrugLinksSetting?.value],
  );

  const [selectedDrugNameId, setSelectedDrugNameId] = useState("");
  const [selectedBrandId, setSelectedBrandId] = useState("");
  const [selectedDosageId, setSelectedDosageId] = useState("");
  const [occurredAt, setOccurredAt] = useState(toDateTimeLocalString(new Date()));
  const [notes, setNotes] = useState("");
  const [withFood, setWithFood] = useState(false);
  const [errors, setErrors] = useState<MedicationFormErrors>({});
  const [isSaving, setIsSaving] = useState(false);

  const [isAddingDrugName, setIsAddingDrugName] = useState(false);
  const [newDrugName, setNewDrugName] = useState("");
  const [newDrugMolecule, setNewDrugMolecule] = useState<string>("");
  const [newDrugLinkId, setNewDrugLinkId] = useState("");
  const [isAddingBrand, setIsAddingBrand] = useState(false);
  const [newBrandName, setNewBrandName] = useState("");
  const [isAddingDosage, setIsAddingDosage] = useState(false);
  const [newDose, setNewDose] = useState("");
  const [newDoseUnit, setNewDoseUnit] = useState("");

  const brands = useMedCatalogBrands(selectedDrugNameId || undefined);
  const dosages = useMedCatalogDosages(selectedBrandId || undefined);

  useEffect(() => {
    const savedSelection = lastMedication?.value;
    if (!savedSelection || selectedDrugNameId) {
      return;
    }

    if (types.some((type) => type.id === savedSelection.typeId)) {
      setSelectedDrugNameId(savedSelection.typeId);
      setSelectedBrandId(savedSelection.brandId);
      setSelectedDosageId(savedSelection.dosageId);
    }
  }, [lastMedication, selectedDrugNameId, types]);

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

  const drugNameOptions: SelectOption[] = types.map((type) => ({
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
  const knownDoseUnits = useMemo(() => {
    const unitSet = new Set<string>();
    for (const dosage of dosages) {
      const normalized = dosage.unit.trim();
      if (normalized) {
        unitSet.add(normalized);
      }
    }

    if (newDoseUnit.trim()) {
      unitSet.add(newDoseUnit.trim());
    }

    return Array.from(unitSet)
      .sort((left, right) => left.localeCompare(right))
      .map((unit) => ({ value: unit, label: unit }));
  }, [dosages, newDoseUnit]);

  const selectedDrugName = useMemo(
    () => types.find((type) => type.id === selectedDrugNameId),
    [selectedDrugNameId, types],
  );
  const selectedBrand = useMemo(
    () => brands.find((brand) => brand.id === selectedBrandId),
    [brands, selectedBrandId],
  );
  const selectedDosage = useMemo(
    () => dosages.find((dosage) => dosage.id === selectedDosageId),
    [dosages, selectedDosageId],
  );
  const moleculeOptions = useMemo<SelectOption[]>(
    () =>
      Array.from(new Set(DRUG_LIBRARY.map((drug) => drug.molecule)))
        .sort((left, right) => left.localeCompare(right))
        .map((molecule) => ({
          value: molecule,
          label: formatMoleculeLabel(molecule),
        })),
    [],
  );
  const linkedDrugOptions = useMemo<SelectOption[]>(
    () =>
      DRUG_LIBRARY.filter((drug) => drug.molecule === newDrugMolecule).map((drug) => ({
        value: drug.id,
        label: `${drug.name} (${formatReleaseTypeLabel(drug.releaseType)})`,
      })),
    [newDrugMolecule],
  );
  const selectedDrugProfile = useMemo(() => {
    if (!selectedDrugNameId) {
      return undefined;
    }

    const linkedDrugId = medTypeDrugLinks[selectedDrugNameId];
    const byTypeLink = linkedDrugId ? getDrugById(linkedDrugId) : undefined;
    if (byTypeLink) {
      return byTypeLink;
    }

    if (!selectedDrugName) {
      return undefined;
    }

    return getDrugById(normalizeDrugIdentifier(selectedDrugName.name));
  }, [medTypeDrugLinks, selectedDrugName, selectedDrugNameId]);

  useEffect(() => {
    const defaultWithFood = shouldDefaultWithFood(selectedDrugProfile);
    setWithFood(defaultWithFood);
  }, [selectedDrugProfile]);

  const handleDrugNameChange = (drugNameId: string) => {
    setSelectedDrugNameId(drugNameId);
    setSelectedBrandId("");
    setSelectedDosageId("");
    setErrors((current) => ({ ...current, drugNameId: undefined }));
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

  const handleAddDrugName = async () => {
    const name = newDrugName.trim();
    if (!name) {
      return;
    }

    const createdType = await createMedType(name);
    const maybeLinkedDrug =
      (newDrugLinkId ? getDrugById(newDrugLinkId) : undefined) ??
      getDrugById(normalizeDrugIdentifier(name));
    if (maybeLinkedDrug) {
      await setDrugLinkForType(createdType.id, maybeLinkedDrug.id);
    }

    setSelectedDrugNameId(createdType.id);
    setSelectedBrandId("");
    setSelectedDosageId("");
    setNewDrugName("");
    setNewDrugMolecule("");
    setNewDrugLinkId("");
    setIsAddingDrugName(false);
  };

  const handleAddBrand = async () => {
    if (!selectedDrugNameId) {
      return;
    }

    const name = newBrandName.trim();
    if (!name) {
      return;
    }

    const createdBrand = await createMedBrand(selectedDrugNameId, name);
    setSelectedBrandId(createdBrand.id);
    setSelectedDosageId("");
    setNewBrandName("");
    setIsAddingBrand(false);
  };

  const handleAddDosage = async () => {
    if (!selectedBrandId) {
      return;
    }

    const dose = Number.parseFloat(newDose);
    const doseUnit = newDoseUnit.trim();
    if (!Number.isFinite(dose) || dose <= 0 || !doseUnit) {
      return;
    }

    const createdDosage = await createMedDosage(selectedBrandId, dose, doseUnit);
    setSelectedDosageId(createdDosage.id);
    setNewDose("");
    setNewDoseUnit("");
    setIsAddingDosage(false);
  };

  const handleSave = async () => {

    const nextErrors: MedicationFormErrors = {};
    if (!selectedDrugNameId) {
      nextErrors.drugNameId = "Select a drug name.";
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

    if (!selectedDrugName || !selectedBrand || !selectedDosage) {
      return;
    }

    try {
      setIsSaving(true);
      const linkedDrugId = await getLinkedDrugId(selectedDrugNameId, selectedDrugName.name);
      const linkedDrug = linkedDrugId ? getDrugById(linkedDrugId) : undefined;
      const doseEvent = buildDoseEvent(occurredAtTimestamp, selectedDosage.dose, withFood);
      const referencePeak =
        linkedDrug && doseEvent
          ? await computeLinkedReferencePeak(linkedDrug, doseEvent)
          : undefined;

      await createEntry({
        type: "medication",
        occurredAt: occurredAtTimestamp,
        data: {
          drugName: selectedDrugName.name,
          brand: selectedBrand.name,
          dose: selectedDosage.dose,
          doseUnit: selectedDosage.unit,
          drugId: linkedDrug?.id,
          withFood,
          referencePeak,
          notes: notes.trim() || undefined,
        },
      });

      await setSetting<LastMedicationSetting>(LAST_MEDICATION_KEY, {
        typeId: selectedDrugNameId,
        brandId: selectedBrandId,
        dosageId: selectedDosageId,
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
        label="Drug name"
        value={selectedDrugNameId}
        onChange={handleDrugNameChange}
        options={drugNameOptions}
        placeholder="Select drug name"
        error={errors.drugNameId}
        onAddNew={() => setIsAddingDrugName(true)}
      />
      {isAddingDrugName ? (
        <InlineAddDrugName
          value={newDrugName}
          onChange={setNewDrugName}
          molecule={newDrugMolecule}
          onMoleculeChange={(nextMolecule) => {
            setNewDrugMolecule(nextMolecule);
            setNewDrugLinkId("");
          }}
          linkedDrugId={newDrugLinkId}
          onLinkedDrugChange={setNewDrugLinkId}
          moleculeOptions={moleculeOptions}
          linkedDrugOptions={linkedDrugOptions}
          onSubmit={handleAddDrugName}
          onCancel={() => {
            setIsAddingDrugName(false);
            setNewDrugName("");
            setNewDrugMolecule("");
            setNewDrugLinkId("");
          }}
        />
      ) : null}

      <Select
        label="Brand"
        value={selectedBrandId}
        onChange={handleBrandChange}
        options={brandOptions}
        placeholder={selectedDrugNameId ? "Select brand" : "Select drug name first"}
        error={errors.brandId}
        disabled={!selectedDrugNameId}
        onAddNew={selectedDrugNameId ? () => setIsAddingBrand(true) : undefined}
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
            setNewDoseUnit("");
          }}
          unitOptions={knownDoseUnits}
        />
      ) : null}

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
        {selectedDrugProfile?.id === "medikinet_xl"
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

interface InlineAddTypeProps {
  value: string;
  onChange: (value: string) => void;
  molecule: string;
  onMoleculeChange: (molecule: string) => void;
  linkedDrugId: string;
  onLinkedDrugChange: (drugId: string) => void;
  moleculeOptions: SelectOption[];
  linkedDrugOptions: SelectOption[];
  onSubmit: () => Promise<void>;
  onCancel: () => void;
}

function InlineAddDrugName({
  value,
  onChange,
  molecule,
  onMoleculeChange,
  linkedDrugId,
  onLinkedDrugChange,
  moleculeOptions,
  linkedDrugOptions,
  onSubmit,
  onCancel,
}: InlineAddTypeProps) {
  return (
    <div className={styles.inlineAddForm}>
      <Input label="New drug name" value={value} onChange={onChange} />
      <Select
        label="Molecule (optional)"
        value={molecule}
        onChange={onMoleculeChange}
        options={moleculeOptions}
        placeholder="Select molecule to filter library drugs"
      />
      <Select
        label="Link to library drug (optional)"
        value={linkedDrugId}
        onChange={onLinkedDrugChange}
        options={linkedDrugOptions}
        placeholder={molecule ? "Select library drug" : "Select molecule first"}
        disabled={!molecule}
      />
      <div className={styles.inlineActions}>
        <Button
          type="button"
          onClick={() => {
            void onSubmit();
          }}
        >
          Add drug name
        </Button>
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

interface InlineAddBrandProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => Promise<void>;
  onCancel: () => void;
}

function InlineAddBrand({ value, onChange, onSubmit, onCancel }: InlineAddBrandProps) {
  return (
    <div className={styles.inlineAddForm}>
      <Input label="New brand" value={value} onChange={onChange} />
      <div className={styles.inlineActions}>
        <Button
          type="button"
          onClick={() => {
            void onSubmit();
          }}
        >
          Add brand
        </Button>
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

interface InlineAddDosageProps {
  dose: string;
  doseUnit: string;
  onDoseChange: (dose: string) => void;
  onDoseUnitChange: (unit: string) => void;
  onSubmit: () => Promise<void>;
  onCancel: () => void;
  unitOptions: SelectOption[];
}

function InlineAddDosage({
  dose,
  doseUnit,
  onDoseChange,
  onDoseUnitChange,
  onSubmit,
  onCancel,
  unitOptions,
}: InlineAddDosageProps) {
  const combinedUnitOptions = useMemo(() => {
    const unitSet = new Set<string>();
    for (const option of unitOptions) {
      const normalized = option.value.trim();
      if (normalized) {
        unitSet.add(normalized);
      }
    }
    const typedUnit = doseUnit.trim();
    if (typedUnit) {
      unitSet.add(typedUnit);
    }
    return Array.from(unitSet)
      .sort((left, right) => left.localeCompare(right))
      .map((unit) => ({ value: unit, label: unit }));
  }, [doseUnit, unitOptions]);

  return (
    <div className={styles.inlineAddForm}>
      <div className={styles.inlineGrid}>
        <Input label="Dose" type="number" value={dose} onChange={onDoseChange} min={0} step={0.01} />
        <Select
          label="Unit"
          value={doseUnit}
          onChange={onDoseUnitChange}
          options={combinedUnitOptions}
          placeholder="Type a unit below or select one"
        />
        <Input
          label="Or enter a new unit"
          value={doseUnit}
          onChange={onDoseUnitChange}
          placeholder="e.g. mg"
        />
      </div>
      <div className={styles.inlineActions}>
        <Button
          type="button"
          onClick={() => {
            void onSubmit();
          }}
        >
          Add dosage
        </Button>
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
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

async function setDrugLinkForType(typeId: string, drugId: string): Promise<void> {
  const links = (await getSetting<Record<string, string>>(MED_TYPE_DRUG_LINKS_KEY)) ?? {};
  const nextLinks = {
    ...links,
    [typeId]: drugId,
  };
  await setSetting<Record<string, string>>(MED_TYPE_DRUG_LINKS_KEY, nextLinks);
}

function shouldDefaultWithFood(drug?: Drug): boolean {
  return drug?.id === "medikinet_xl";
}

function normalizeDrugIdentifier(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_");
}

function buildDoseEvent(time: number, doseMg: number, withFood: boolean): DoseEvent | undefined {
  if (!Number.isFinite(time) || !Number.isFinite(doseMg) || doseMg <= 0) {
    return undefined;
  }

  return {
    time,
    doseMg,
    withFood,
  };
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

function formatMoleculeLabel(molecule: string): string {
  return molecule
    .split("_")
    .map((part) => `${part.slice(0, 1).toUpperCase()}${part.slice(1)}`)
    .join(" ");
}

function formatReleaseTypeLabel(releaseType: string): string {
  return releaseType
    .split("_")
    .map((part) => part.toUpperCase())
    .join(" ");
}

async function getLinkedDrugId(typeId: string, typeName: string): Promise<string | undefined> {
  const links = await getSetting<Record<string, string>>(MED_TYPE_DRUG_LINKS_KEY);
  const linkedDrugId = links?.[typeId];
  if (linkedDrugId) {
    return linkedDrugId;
  }

  return getDrugById(normalizeDrugIdentifier(typeName))?.id;
}
