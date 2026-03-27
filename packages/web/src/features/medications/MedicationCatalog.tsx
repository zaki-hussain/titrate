import { useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { Button } from "@/components/Button/Button";
import { Card } from "@/components/Card/Card";
import { ConfirmModal } from "@/components/ConfirmModal/ConfirmModal";
import { DRUG_LIBRARY } from "@/data/drug-library";
import { db } from "@/db/database";
import {
  useCustomDrugs,
  useEntries,
  useMedCatalogTypes,
  useSetting,
} from "@/db/hooks";
import {
  createCustomDrug,
  createMedBrand,
  createMedDosage,
  createMedType,
  deleteCustomDrug,
  deleteMedBrand,
  deleteMedDosage,
  deleteMedType,
  setSetting,
  updateMedBrand,
  updateMedDosage,
  updateMedType,
} from "@/db/operations";
import type {
  Drug,
  Entry,
  MedicationCatalogBrand,
  MedicationCatalogDosage,
  Molecule,
  Phase,
  ReleaseType,
} from "@/types/metrics";
import styles from "@/features/medications/MedicationCatalog.module.css";

const MED_TYPE_DRUG_LINKS_KEY = "medTypeDrugLinks";
const PHASE_SUM_TOLERANCE = 1e-6;

const MOLECULE_OPTIONS: readonly Molecule[] = [
  "methylphenidate",
  "dexmethylphenidate",
  "d_amphetamine",
  "mixed_amphetamine_salts",
  "lisdexamfetamine",
  "atomoxetine",
  "guanfacine",
  "viloxazine",
  "other",
];

const RELEASE_TYPE_OPTIONS: readonly ReleaseType[] = [
  "ir",
  "xr_biphasic",
  "xr_oros",
  "xr_prodrug",
  "xr_custom",
];

type EditingState =
  | { kind: "type"; id: string; name: string }
  | { kind: "brand"; id: string; name: string }
  | { kind: "dosage"; id: string; dose: string; unit: string }
  | null;

type PendingDelete =
  | { kind: "type"; id: string; label: string; referenceCount: number }
  | { kind: "brand"; id: string; label: string; referenceCount: number }
  | { kind: "dosage"; id: string; label: string; referenceCount: number }
  | { kind: "customDrug"; id: string; label: string; referenceCount: number }
  | null;

interface MedicationEntrySnapshot {
  drugName?: string;
  brand?: string;
  dose?: number;
  doseUnit?: string;
  drugId?: string;
}

interface EditablePhase {
  id: string;
  fraction: string;
  tLagHr: string;
  kA: string;
}

export function MedicationCatalog() {
  const types = useMedCatalogTypes();
  const brands = useLiveQuery(
    async () => db.medCatalogBrands.toArray(),
    [],
    [] as MedicationCatalogBrand[],
  );
  const dosages = useLiveQuery(
    async () => db.medCatalogDosages.toArray(),
    [],
    [] as MedicationCatalogDosage[],
  );
  const medicationEntries = useEntries("medication");
  const customDrugs = useCustomDrugs();
  const medTypeDrugLinks =
    useSetting<Record<string, string>>(MED_TYPE_DRUG_LINKS_KEY)?.value ?? {};

  const [editing, setEditing] = useState<EditingState>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete>(null);

  const [isAddingType, setIsAddingType] = useState(false);
  const [newTypeName, setNewTypeName] = useState("");
  const [newTypeMolecule, setNewTypeMolecule] = useState("");
  const [newTypeLinkedDrugId, setNewTypeLinkedDrugId] = useState("");

  const [addingBrandTypeId, setAddingBrandTypeId] = useState<string | null>(null);
  const [newBrandName, setNewBrandName] = useState("");

  const [addingDosageBrandId, setAddingDosageBrandId] = useState<string | null>(null);
  const [newDosageDose, setNewDosageDose] = useState("");
  const [newDosageUnit, setNewDosageUnit] = useState("mg");

  const [customDrugName, setCustomDrugName] = useState("");
  const [customDrugMolecule, setCustomDrugMolecule] = useState<Molecule>("other");
  const [customDrugReleaseType, setCustomDrugReleaseType] =
    useState<ReleaseType>("xr_custom");
  const [customDrugHalfLife, setCustomDrugHalfLife] = useState("");
  const [customDrugFoodLag, setCustomDrugFoodLag] = useState("0");
  const [customDrugFoodKAMultiplier, setCustomDrugFoodKAMultiplier] = useState("1");
  const [customDrugAvailableDoses, setCustomDrugAvailableDoses] = useState("");
  const [customDrugNotes, setCustomDrugNotes] = useState("");
  const [customDrugPhases, setCustomDrugPhases] = useState<EditablePhase[]>([
    createEmptyPhase("1", "0", "1"),
  ]);
  const [customDrugError, setCustomDrugError] = useState<string | null>(null);

  const medicationSnapshots = useMemo(
    () => medicationEntries.map(toMedicationEntrySnapshot),
    [medicationEntries],
  );

  const brandsByTypeId = useMemo(() => {
    const grouped = new Map<string, MedicationCatalogBrand[]>();
    for (const brand of brands) {
      const list = grouped.get(brand.typeId) ?? [];
      list.push(brand);
      grouped.set(brand.typeId, list);
    }

    for (const list of grouped.values()) {
      list.sort((left, right) => left.sortOrder - right.sortOrder);
    }

    return grouped;
  }, [brands]);

  const dosagesByBrandId = useMemo(() => {
    const grouped = new Map<string, MedicationCatalogDosage[]>();
    for (const dosage of dosages) {
      const list = grouped.get(dosage.brandId) ?? [];
      list.push(dosage);
      grouped.set(dosage.brandId, list);
    }

    for (const list of grouped.values()) {
      list.sort((left, right) => left.sortOrder - right.sortOrder);
    }

    return grouped;
  }, [dosages]);

  const linkedLibraryOptions = useMemo(() => {
    if (!newTypeMolecule) {
      return [] as Drug[];
    }
    return DRUG_LIBRARY.filter((drug) => drug.molecule === newTypeMolecule);
  }, [newTypeMolecule]);

  const handleAddType = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedName = newTypeName.trim();
    if (!normalizedName) {
      return;
    }

    const createdType = await createMedType(normalizedName);
    const linkedDrug =
      DRUG_LIBRARY.find((drug) => drug.id === newTypeLinkedDrugId) ??
      DRUG_LIBRARY.find(
        (drug) => drug.id === normalizeDrugIdentifier(normalizedName),
      );

    if (linkedDrug) {
      const nextLinks = {
        ...medTypeDrugLinks,
        [createdType.id]: linkedDrug.id,
      };
      await setSetting<Record<string, string>>(MED_TYPE_DRUG_LINKS_KEY, nextLinks);
    }

    setNewTypeName("");
    setNewTypeMolecule("");
    setNewTypeLinkedDrugId("");
    setIsAddingType(false);
  };

  const handleAddBrand = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!addingBrandTypeId) {
      return;
    }

    const normalizedName = newBrandName.trim();
    if (!normalizedName) {
      return;
    }

    await createMedBrand(addingBrandTypeId, normalizedName);
    setNewBrandName("");
    setAddingBrandTypeId(null);
  };

  const handleAddDosage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!addingDosageBrandId) {
      return;
    }

    const parsedDose = Number.parseFloat(newDosageDose);
    if (!Number.isFinite(parsedDose) || parsedDose <= 0) {
      return;
    }

    await createMedDosage(addingDosageBrandId, parsedDose, newDosageUnit.trim());
    setNewDosageDose("");
    setNewDosageUnit("mg");
    setAddingDosageBrandId(null);
  };

  const handleSaveEdit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editing) {
      return;
    }

    if (editing.kind === "type") {
      const normalizedName = editing.name.trim();
      if (!normalizedName) {
        return;
      }

      await updateMedType(editing.id, normalizedName);
      setEditing(null);
      return;
    }

    if (editing.kind === "brand") {
      const normalizedName = editing.name.trim();
      if (!normalizedName) {
        return;
      }

      await updateMedBrand(editing.id, normalizedName);
      setEditing(null);
      return;
    }

    const parsedDose = Number.parseFloat(editing.dose);
    if (!Number.isFinite(parsedDose) || parsedDose <= 0) {
      return;
    }

    await updateMedDosage(editing.id, parsedDose, editing.unit.trim());
    setEditing(null);
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) {
      return;
    }

    if (pendingDelete.kind === "type") {
      await deleteMedType(pendingDelete.id);
    } else if (pendingDelete.kind === "brand") {
      await deleteMedBrand(pendingDelete.id);
    } else if (pendingDelete.kind === "dosage") {
      await deleteMedDosage(pendingDelete.id);
    } else {
      await deleteCustomDrug(pendingDelete.id);
    }

    setPendingDelete(null);
  };

  const handleAddCustomPhase = () => {
    setCustomDrugPhases((current) => [...current, createEmptyPhase("0", "0", "1")]);
  };

  const handleRemoveCustomPhase = (phaseId: string) => {
    setCustomDrugPhases((current) =>
      current.length <= 1 ? current : current.filter((phase) => phase.id !== phaseId),
    );
  };

  const handleUpdateCustomPhase = (
    phaseId: string,
    field: keyof EditablePhase,
    value: string,
  ) => {
    setCustomDrugPhases((current) =>
      current.map((phase) =>
        phase.id === phaseId ? { ...phase, [field]: value } : phase,
      ),
    );
  };

  const handleCreateCustomDrug = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCustomDrugError(null);

    const normalizedName = customDrugName.trim();
    if (!normalizedName) {
      setCustomDrugError("Custom drug name is required.");
      return;
    }

    const normalizedId = normalizeDrugIdentifier(normalizedName);
    if (!normalizedId) {
      setCustomDrugError("Custom drug name must include letters or numbers.");
      return;
    }

    if (
      DRUG_LIBRARY.some((drug) => drug.id === normalizedId) ||
      customDrugs.some((drug) => drug.id === normalizedId)
    ) {
      setCustomDrugError("A drug with this ID already exists. Use a different name.");
      return;
    }

    const parsedHalfLife = Number.parseFloat(customDrugHalfLife);
    if (!Number.isFinite(parsedHalfLife) || parsedHalfLife <= 0) {
      setCustomDrugError("Half-life must be a positive number.");
      return;
    }

    const parsedFoodLag = Number.parseFloat(customDrugFoodLag);
    if (!Number.isFinite(parsedFoodLag) || parsedFoodLag < 0) {
      setCustomDrugError("Food lag shift must be a non-negative number.");
      return;
    }

    const parsedFoodKAMultiplier = Number.parseFloat(customDrugFoodKAMultiplier);
    if (!Number.isFinite(parsedFoodKAMultiplier) || parsedFoodKAMultiplier <= 0) {
      setCustomDrugError("Food kA multiplier must be a positive number.");
      return;
    }

    const parsedDoses = parseDoseList(customDrugAvailableDoses);
    if (parsedDoses.length === 0) {
      setCustomDrugError("Provide at least one dose (comma-separated).");
      return;
    }

    const parsedPhases: Phase[] = [];
    for (const phase of customDrugPhases) {
      const fraction = Number.parseFloat(phase.fraction);
      const tLagHr = Number.parseFloat(phase.tLagHr);
      const kA = Number.parseFloat(phase.kA);

      if (!Number.isFinite(fraction) || fraction <= 0) {
        setCustomDrugError("Each phase fraction must be a positive number.");
        return;
      }
      if (!Number.isFinite(tLagHr) || tLagHr < 0) {
        setCustomDrugError("Each phase lag must be a non-negative number.");
        return;
      }
      if (!Number.isFinite(kA) || kA <= 0) {
        setCustomDrugError("Each phase kA must be a positive number.");
        return;
      }

      parsedPhases.push({ fraction, tLagHr, kA });
    }

    const fractionSum = parsedPhases.reduce(
      (total, phase) => total + phase.fraction,
      0,
    );
    if (Math.abs(fractionSum - 1) > PHASE_SUM_TOLERANCE) {
      setCustomDrugError("Phase fractions must sum to 1.0.");
      return;
    }

    await createCustomDrug({
      name: normalizedName,
      molecule: customDrugMolecule,
      releaseType: customDrugReleaseType,
      tHalfHr: parsedHalfLife,
      phases: parsedPhases,
      foodEffect: {
        tLagShiftHr: parsedFoodLag,
        kAMultiplier: parsedFoodKAMultiplier,
      },
      availableDoses: parsedDoses,
      notes: customDrugNotes.trim() || "Custom PK profile",
    });

    setCustomDrugName("");
    setCustomDrugMolecule("other");
    setCustomDrugReleaseType("xr_custom");
    setCustomDrugHalfLife("");
    setCustomDrugFoodLag("0");
    setCustomDrugFoodKAMultiplier("1");
    setCustomDrugAvailableDoses("");
    setCustomDrugNotes("");
    setCustomDrugPhases([createEmptyPhase("1", "0", "1")]);
    setCustomDrugError(null);
  };

  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <Link to="/settings" className={styles.backLink}>
          &larr; Back to Settings
        </Link>
        <h2 className={styles.title}>Manage Medications</h2>
        <p className={styles.subtitle}>
          Maintain drug names, brands, doses, and pharmacokinetic profiles.
        </p>
      </header>

      <div className={styles.typeList}>
        {types.length === 0 ? (
          <Card className={styles.emptyState}>
            <p className={styles.emptyText}>No drug names yet. Add your first one below.</p>
          </Card>
        ) : null}

        {types.map((type) => {
          const typeBrands = brandsByTypeId.get(type.id) ?? [];
          const linkedDrug = getLinkedDrugForType(type.id, type.name, medTypeDrugLinks);

          return (
            <Card key={type.id} className={styles.typeCard}>
              {editing?.kind === "type" && editing.id === type.id ? (
                <form className={styles.inlineForm} onSubmit={(event) => void handleSaveEdit(event)}>
                  <label className={styles.inlineLabel} htmlFor={`edit-type-${type.id}`}>
                    Drug name
                  </label>
                  <input
                    id={`edit-type-${type.id}`}
                    className={styles.inlineInput}
                    value={editing.name}
                    onChange={(event) =>
                      setEditing({ ...editing, name: event.target.value })
                    }
                    autoFocus
                  />
                  <div className={styles.inlineActions}>
                    <Button type="submit" variant="primary">
                      Save
                    </Button>
                    <Button type="button" variant="secondary" onClick={() => setEditing(null)}>
                      Cancel
                    </Button>
                  </div>
                </form>
              ) : (
                <>
                  <div className={styles.itemRow}>
                    <button
                      type="button"
                      className={styles.itemName}
                      onClick={() =>
                        setEditing({ kind: "type", id: type.id, name: type.name })
                      }
                    >
                      {type.name}
                    </button>
                    <div className={styles.itemActions}>
                      <button
                        type="button"
                        className={styles.actionButton}
                        onClick={() =>
                          setEditing({ kind: "type", id: type.id, name: type.name })
                        }
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className={`${styles.actionButton} ${styles.actionDanger}`}
                        onClick={() =>
                          setPendingDelete({
                            kind: "type",
                            id: type.id,
                            label: type.name,
                            referenceCount: countTypeReferences(
                              medicationSnapshots,
                              type.name,
                            ),
                          })
                        }
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                  <p className={styles.pkMetaText}>
                    {linkedDrug
                      ? `PK link: ${linkedDrug.name} · t1/2 ${linkedDrug.tHalfHr} h · ${formatReleaseTypeLabel(linkedDrug.releaseType)}`
                      : "PK link: none"}
                  </p>
                </>
              )}

              <div className={styles.brandList}>
                {typeBrands.length === 0 ? (
                  <p className={styles.helperText}>No brands under this drug name yet.</p>
                ) : null}

                {typeBrands.map((brand) => {
                  const brandDosages = dosagesByBrandId.get(brand.id) ?? [];

                  return (
                    <div key={brand.id} className={styles.brandBlock}>
                      {editing?.kind === "brand" && editing.id === brand.id ? (
                        <form
                          className={styles.inlineForm}
                          onSubmit={(event) => void handleSaveEdit(event)}
                        >
                          <label className={styles.inlineLabel} htmlFor={`edit-brand-${brand.id}`}>
                            Brand name
                          </label>
                          <input
                            id={`edit-brand-${brand.id}`}
                            className={styles.inlineInput}
                            value={editing.name}
                            onChange={(event) =>
                              setEditing({ ...editing, name: event.target.value })
                            }
                            autoFocus
                          />
                          <div className={styles.inlineActions}>
                            <Button type="submit" variant="primary">
                              Save
                            </Button>
                            <Button
                              type="button"
                              variant="secondary"
                              onClick={() => setEditing(null)}
                            >
                              Cancel
                            </Button>
                          </div>
                        </form>
                      ) : (
                        <div className={styles.itemRow}>
                          <button
                            type="button"
                            className={styles.itemName}
                            onClick={() =>
                              setEditing({ kind: "brand", id: brand.id, name: brand.name })
                            }
                          >
                            {brand.name}
                          </button>
                          <div className={styles.itemActions}>
                            <button
                              type="button"
                              className={styles.actionButton}
                              onClick={() =>
                                setEditing({
                                  kind: "brand",
                                  id: brand.id,
                                  name: brand.name,
                                })
                              }
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className={`${styles.actionButton} ${styles.actionDanger}`}
                              onClick={() =>
                                setPendingDelete({
                                  kind: "brand",
                                  id: brand.id,
                                  label: brand.name,
                                  referenceCount: countBrandReferences(
                                    medicationSnapshots,
                                    brand.name,
                                  ),
                                })
                              }
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      )}

                      <ul className={styles.dosageList}>
                        {brandDosages.length === 0 ? (
                          <li className={styles.helperText}>No dosages under this brand yet.</li>
                        ) : null}

                        {brandDosages.map((dosage) => {
                          const dosageLabel = `${dosage.dose} ${dosage.unit}`;
                          return (
                            <li key={dosage.id} className={styles.dosageItem}>
                              {editing?.kind === "dosage" && editing.id === dosage.id ? (
                                <form
                                  className={styles.inlineForm}
                                  onSubmit={(event) => void handleSaveEdit(event)}
                                >
                                  <label
                                    className={styles.inlineLabel}
                                    htmlFor={`edit-dosage-${dosage.id}`}
                                  >
                                    Dose
                                  </label>
                                  <input
                                    id={`edit-dosage-${dosage.id}`}
                                    className={styles.inlineInput}
                                    type="number"
                                    min="0"
                                    step="any"
                                    value={editing.dose}
                                    onChange={(event) =>
                                      setEditing({ ...editing, dose: event.target.value })
                                    }
                                    autoFocus
                                  />

                                  <label
                                    className={styles.inlineLabel}
                                    htmlFor={`edit-unit-${dosage.id}`}
                                  >
                                    Unit
                                  </label>
                                  <input
                                    id={`edit-unit-${dosage.id}`}
                                    className={styles.inlineInput}
                                    value={editing.unit}
                                    onChange={(event) =>
                                      setEditing({ ...editing, unit: event.target.value })
                                    }
                                  />

                                  <div className={styles.inlineActions}>
                                    <Button type="submit" variant="primary">
                                      Save
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="secondary"
                                      onClick={() => setEditing(null)}
                                    >
                                      Cancel
                                    </Button>
                                  </div>
                                </form>
                              ) : (
                                <div className={styles.itemRow}>
                                  <button
                                    type="button"
                                    className={styles.itemName}
                                    onClick={() =>
                                      setEditing({
                                        kind: "dosage",
                                        id: dosage.id,
                                        dose: String(dosage.dose),
                                        unit: dosage.unit,
                                      })
                                    }
                                  >
                                    {dosageLabel}
                                  </button>
                                  <div className={styles.itemActions}>
                                    <button
                                      type="button"
                                      className={styles.actionButton}
                                      onClick={() =>
                                        setEditing({
                                          kind: "dosage",
                                          id: dosage.id,
                                          dose: String(dosage.dose),
                                          unit: dosage.unit,
                                        })
                                      }
                                    >
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      className={`${styles.actionButton} ${styles.actionDanger}`}
                                      onClick={() =>
                                        setPendingDelete({
                                          kind: "dosage",
                                          id: dosage.id,
                                          label: dosageLabel,
                                          referenceCount: countDosageReferences(
                                            medicationSnapshots,
                                            brand.name,
                                            dosage.dose,
                                            dosage.unit,
                                          ),
                                        })
                                      }
                                    >
                                      Delete
                                    </button>
                                  </div>
                                </div>
                              )}
                            </li>
                          );
                        })}
                      </ul>

                      {addingDosageBrandId === brand.id ? (
                        <form
                          className={styles.inlineForm}
                          onSubmit={(event) => void handleAddDosage(event)}
                        >
                          <label className={styles.inlineLabel} htmlFor={`add-dose-${brand.id}`}>
                            Dose
                          </label>
                          <input
                            id={`add-dose-${brand.id}`}
                            className={styles.inlineInput}
                            type="number"
                            min="0"
                            step="any"
                            value={newDosageDose}
                            onChange={(event) => setNewDosageDose(event.target.value)}
                            autoFocus
                          />

                          <label className={styles.inlineLabel} htmlFor={`add-unit-${brand.id}`}>
                            Unit
                          </label>
                          <input
                            id={`add-unit-${brand.id}`}
                            className={styles.inlineInput}
                            value={newDosageUnit}
                            onChange={(event) => setNewDosageUnit(event.target.value)}
                          />

                          <div className={styles.inlineActions}>
                            <Button type="submit" variant="primary">
                              Add dosage
                            </Button>
                            <Button
                              type="button"
                              variant="secondary"
                              onClick={() => {
                                setAddingDosageBrandId(null);
                                setNewDosageDose("");
                                setNewDosageUnit("mg");
                              }}
                            >
                              Cancel
                            </Button>
                          </div>
                        </form>
                      ) : (
                        <button
                          type="button"
                          className={styles.addNestedButton}
                          onClick={() => {
                            setAddingDosageBrandId(brand.id);
                            setNewDosageDose("");
                            setNewDosageUnit("mg");
                          }}
                        >
                          + Add dosage
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {addingBrandTypeId === type.id ? (
                <form className={styles.inlineForm} onSubmit={(event) => void handleAddBrand(event)}>
                  <label className={styles.inlineLabel} htmlFor={`add-brand-${type.id}`}>
                    Brand name
                  </label>
                  <input
                    id={`add-brand-${type.id}`}
                    className={styles.inlineInput}
                    value={newBrandName}
                    onChange={(event) => setNewBrandName(event.target.value)}
                    autoFocus
                  />
                  <div className={styles.inlineActions}>
                    <Button type="submit" variant="primary">
                      Add brand
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => {
                        setAddingBrandTypeId(null);
                        setNewBrandName("");
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              ) : (
                <button
                  type="button"
                  className={styles.addNestedButton}
                  onClick={() => {
                    setAddingBrandTypeId(type.id);
                    setNewBrandName("");
                  }}
                >
                  + Add brand
                </button>
              )}
            </Card>
          );
        })}
      </div>

      <Card className={styles.addTypeCard}>
        {isAddingType ? (
          <form className={styles.inlineForm} onSubmit={(event) => void handleAddType(event)}>
            <label className={styles.inlineLabel} htmlFor="add-medication-type">
              Drug name
            </label>
            <input
              id="add-medication-type"
              className={styles.inlineInput}
              value={newTypeName}
              onChange={(event) => setNewTypeName(event.target.value)}
              autoFocus
            />

            <label className={styles.inlineLabel} htmlFor="add-medication-type-molecule">
              Molecule (for filtering)
            </label>
            <select
              id="add-medication-type-molecule"
              className={styles.inlineSelect}
              value={newTypeMolecule}
              onChange={(event) => {
                setNewTypeMolecule(event.target.value);
                setNewTypeLinkedDrugId("");
              }}
            >
              <option value="">Select molecule</option>
              {MOLECULE_OPTIONS.map((molecule) => (
                <option key={molecule} value={molecule}>
                  {formatMoleculeLabel(molecule)}
                </option>
              ))}
            </select>

            <label className={styles.inlineLabel} htmlFor="add-medication-type-link">
              Link to library drug (optional)
            </label>
            <select
              id="add-medication-type-link"
              className={styles.inlineSelect}
              value={newTypeLinkedDrugId}
              onChange={(event) => setNewTypeLinkedDrugId(event.target.value)}
              disabled={!newTypeMolecule}
            >
              <option value="">
                {newTypeMolecule ? "Select library drug" : "Select molecule first"}
              </option>
              {linkedLibraryOptions.map((drug) => (
                <option key={drug.id} value={drug.id}>
                  {drug.name}
                </option>
              ))}
            </select>

            <div className={styles.inlineActions}>
              <Button type="submit" variant="primary">
                Add drug
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setIsAddingType(false);
                  setNewTypeName("");
                  setNewTypeMolecule("");
                  setNewTypeLinkedDrugId("");
                }}
              >
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <Button variant="secondary" onClick={() => setIsAddingType(true)}>
            + Add drug name
          </Button>
        )}
      </Card>

      <Card className={styles.libraryCard}>
        <h3 className={styles.sectionTitle}>Library PK metadata</h3>
        <p className={styles.subtitle}>
          Built-in drug profiles are read-only. You can link medication types to these profiles.
        </p>
        <div className={styles.libraryGrid}>
          {DRUG_LIBRARY.map((drug) => (
            <article key={drug.id} className={styles.libraryDrug}>
              <h4 className={styles.libraryDrugName}>{drug.name}</h4>
              <p className={styles.pkMetaText}>
                t1/2 {drug.tHalfHr} h · {formatReleaseTypeLabel(drug.releaseType)}
              </p>
              <p className={styles.pkMetaText}>
                Phases: {drug.phases.length} · Food lag +{drug.foodEffect.tLagShiftHr} h
              </p>
            </article>
          ))}
        </div>
      </Card>

      <Card className={styles.customDrugCard}>
        <h3 className={styles.sectionTitle}>Custom PK drugs</h3>
        <p className={styles.subtitle}>
          Add custom pharmacokinetic parameters with a phase editor.
        </p>

        <form className={styles.inlineForm} onSubmit={(event) => void handleCreateCustomDrug(event)}>
          <label className={styles.inlineLabel} htmlFor="custom-drug-name">
            Drug name
          </label>
          <input
            id="custom-drug-name"
            className={styles.inlineInput}
            value={customDrugName}
            onChange={(event) => setCustomDrugName(event.target.value)}
          />

          <div className={styles.inlineGrid}>
            <div>
              <label className={styles.inlineLabel} htmlFor="custom-drug-molecule">
                Molecule
              </label>
              <select
                id="custom-drug-molecule"
                className={styles.inlineSelect}
                value={customDrugMolecule}
                onChange={(event) =>
                  setCustomDrugMolecule(event.target.value as Molecule)
                }
              >
                {MOLECULE_OPTIONS.map((molecule) => (
                  <option key={molecule} value={molecule}>
                    {formatMoleculeLabel(molecule)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={styles.inlineLabel} htmlFor="custom-drug-release-type">
                Release type
              </label>
              <select
                id="custom-drug-release-type"
                className={styles.inlineSelect}
                value={customDrugReleaseType}
                onChange={(event) =>
                  setCustomDrugReleaseType(event.target.value as ReleaseType)
                }
              >
                {RELEASE_TYPE_OPTIONS.map((releaseType) => (
                  <option key={releaseType} value={releaseType}>
                    {formatReleaseTypeLabel(releaseType)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className={styles.inlineGrid}>
            <div>
              <label className={styles.inlineLabel} htmlFor="custom-drug-half-life">
                Half-life (hours)
              </label>
              <input
                id="custom-drug-half-life"
                className={styles.inlineInput}
                type="number"
                min="0"
                step="any"
                value={customDrugHalfLife}
                onChange={(event) => setCustomDrugHalfLife(event.target.value)}
              />
            </div>

            <div>
              <label className={styles.inlineLabel} htmlFor="custom-drug-doses">
                Available doses (comma-separated mg)
              </label>
              <input
                id="custom-drug-doses"
                className={styles.inlineInput}
                value={customDrugAvailableDoses}
                onChange={(event) => setCustomDrugAvailableDoses(event.target.value)}
                placeholder="5, 10, 20"
              />
            </div>
          </div>

          <div className={styles.inlineGrid}>
            <div>
              <label className={styles.inlineLabel} htmlFor="custom-drug-food-lag">
                Food lag shift (hours)
              </label>
              <input
                id="custom-drug-food-lag"
                className={styles.inlineInput}
                type="number"
                min="0"
                step="any"
                value={customDrugFoodLag}
                onChange={(event) => setCustomDrugFoodLag(event.target.value)}
              />
            </div>

            <div>
              <label className={styles.inlineLabel} htmlFor="custom-drug-food-ka">
                Food kA multiplier
              </label>
              <input
                id="custom-drug-food-ka"
                className={styles.inlineInput}
                type="number"
                min="0"
                step="any"
                value={customDrugFoodKAMultiplier}
                onChange={(event) => setCustomDrugFoodKAMultiplier(event.target.value)}
              />
            </div>
          </div>

          <label className={styles.inlineLabel}>Absorption phases (fractions must sum to 1.0)</label>
          <div className={styles.phaseList}>
            {customDrugPhases.map((phase, index) => (
              <div key={phase.id} className={styles.phaseRow}>
                <p className={styles.phaseTitle}>Phase {index + 1}</p>
                <div className={styles.inlineGrid}>
                  <div>
                    <label className={styles.inlineLabel} htmlFor={`phase-fraction-${phase.id}`}>
                      Fraction
                    </label>
                    <input
                      id={`phase-fraction-${phase.id}`}
                      className={styles.inlineInput}
                      type="number"
                      min="0"
                      step="any"
                      value={phase.fraction}
                      onChange={(event) =>
                        handleUpdateCustomPhase(phase.id, "fraction", event.target.value)
                      }
                    />
                  </div>
                  <div>
                    <label className={styles.inlineLabel} htmlFor={`phase-lag-${phase.id}`}>
                      Lag (hr)
                    </label>
                    <input
                      id={`phase-lag-${phase.id}`}
                      className={styles.inlineInput}
                      type="number"
                      min="0"
                      step="any"
                      value={phase.tLagHr}
                      onChange={(event) =>
                        handleUpdateCustomPhase(phase.id, "tLagHr", event.target.value)
                      }
                    />
                  </div>
                  <div>
                    <label className={styles.inlineLabel} htmlFor={`phase-ka-${phase.id}`}>
                      kA (hr^-1)
                    </label>
                    <input
                      id={`phase-ka-${phase.id}`}
                      className={styles.inlineInput}
                      type="number"
                      min="0"
                      step="any"
                      value={phase.kA}
                      onChange={(event) =>
                        handleUpdateCustomPhase(phase.id, "kA", event.target.value)
                      }
                    />
                  </div>
                </div>
                <div className={styles.inlineActions}>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => handleRemoveCustomPhase(phase.id)}
                  >
                    Remove phase
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <div className={styles.inlineActions}>
            <Button type="button" variant="secondary" onClick={handleAddCustomPhase}>
              + Add phase
            </Button>
          </div>

          <label className={styles.inlineLabel} htmlFor="custom-drug-notes">
            Notes
          </label>
          <textarea
            id="custom-drug-notes"
            className={styles.notesInput}
            value={customDrugNotes}
            onChange={(event) => setCustomDrugNotes(event.target.value)}
            rows={3}
          />

          {customDrugError ? <p className={styles.errorText}>{customDrugError}</p> : null}

          <div className={styles.inlineActions}>
            <Button type="submit" variant="primary">
              Create custom drug
            </Button>
          </div>
        </form>

        {customDrugs.length > 0 ? (
          <div className={styles.customDrugList}>
            {customDrugs.map((drug) => (
              <article key={drug.id} className={styles.customDrugItem}>
                <div className={styles.itemRow}>
                  <h4 className={styles.libraryDrugName}>{drug.name}</h4>
                  <button
                    type="button"
                    className={`${styles.actionButton} ${styles.actionDanger}`}
                    onClick={() =>
                      setPendingDelete({
                        kind: "customDrug",
                        id: drug.id,
                        label: drug.name,
                        referenceCount: countCustomDrugReferences(
                          medicationSnapshots,
                          drug.id,
                        ),
                      })
                    }
                  >
                    Delete
                  </button>
                </div>
                <p className={styles.pkMetaText}>
                  {formatMoleculeLabel(drug.molecule)} · {formatReleaseTypeLabel(drug.releaseType)} · t1/2 {drug.tHalfHr} h
                </p>
              </article>
            ))}
          </div>
        ) : (
          <p className={styles.helperText}>No custom PK drugs yet.</p>
        )}
      </Card>

      <ConfirmModal
        open={Boolean(pendingDelete)}
        title={pendingDelete ? `Delete ${pendingDelete.label}?` : ""}
        description={buildDeleteDescription(pendingDelete)}
        confirmLabel="Delete"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </section>
  );
}

function toMedicationEntrySnapshot(entry: Entry): MedicationEntrySnapshot {
  if (!entry.data || typeof entry.data !== "object") {
    return {};
  }

  const record = entry.data as Record<string, unknown>;
  const doseValue = record.dose;
  const normalizedDose =
    typeof doseValue === "number"
      ? doseValue
      : typeof doseValue === "string"
        ? Number.parseFloat(doseValue)
        : undefined;

  return {
    drugName:
      typeof record.drugName === "string"
        ? record.drugName
        : typeof record.medicationType === "string"
          ? record.medicationType
          : undefined,
    brand: typeof record.brand === "string" ? record.brand : undefined,
    dose:
      typeof normalizedDose === "number" && Number.isFinite(normalizedDose)
        ? normalizedDose
        : undefined,
    doseUnit: typeof record.doseUnit === "string" ? record.doseUnit : undefined,
    drugId: typeof record.drugId === "string" ? record.drugId : undefined,
  };
}

function countTypeReferences(entries: MedicationEntrySnapshot[], typeName: string): number {
  return entries.filter((entry) => entry.drugName === typeName).length;
}

function countBrandReferences(entries: MedicationEntrySnapshot[], brandName: string): number {
  return entries.filter((entry) => entry.brand === brandName).length;
}

function countDosageReferences(
  entries: MedicationEntrySnapshot[],
  brandName: string,
  dose: number,
  unit: string,
): number {
  return entries.filter(
    (entry) =>
      entry.brand === brandName && entry.dose === dose && entry.doseUnit === unit,
  ).length;
}

function countCustomDrugReferences(
  entries: MedicationEntrySnapshot[],
  drugId: string,
): number {
  return entries.filter((entry) => entry.drugId === drugId).length;
}

function buildDeleteDescription(pendingDelete: PendingDelete): string {
  if (!pendingDelete) {
    return "";
  }

  if (pendingDelete.kind === "customDrug") {
    const warning =
      pendingDelete.referenceCount > 0
        ? ` Warning: ${pendingDelete.referenceCount} logged entr${
            pendingDelete.referenceCount === 1 ? "y references" : "ies reference"
          } this drug profile.`
        : "";
    return `This removes the custom drug profile only. Existing medication entries are preserved as self-described data.${warning}`;
  }

  const warning =
    pendingDelete.referenceCount > 0
      ? ` Warning: ${pendingDelete.referenceCount} logged entr${
          pendingDelete.referenceCount === 1 ? "y references" : "ies reference"
        } this item by value.`
      : "";

  return `This removes the catalog item only. Existing logged entries are kept because entries store resolved values instead of catalog IDs.${warning}`;
}

function normalizeDrugIdentifier(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_");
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

function parseDoseList(value: string): number[] {
  const parsed = value
    .split(",")
    .map((part) => Number.parseFloat(part.trim()))
    .filter((dose) => Number.isFinite(dose) && dose > 0);

  return Array.from(new Set(parsed)).sort((left, right) => left - right);
}

function createEmptyPhase(
  fraction: string,
  tLagHr: string,
  kA: string,
): EditablePhase {
  return {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    fraction,
    tLagHr,
    kA,
  };
}

function getLinkedDrugForType(
  typeId: string,
  typeName: string,
  links: Record<string, string>,
): Drug | undefined {
  const linkedId = links[typeId];
  if (linkedId) {
    const byLink = DRUG_LIBRARY.find((drug) => drug.id === linkedId);
    if (byLink) {
      return byLink;
    }
  }

  const normalizedTypeName = normalizeDrugIdentifier(typeName);
  return DRUG_LIBRARY.find((drug) => drug.id === normalizedTypeName);
}
