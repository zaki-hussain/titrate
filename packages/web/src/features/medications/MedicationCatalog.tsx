import { useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { Button } from "@/components/Button/Button";
import { Card } from "@/components/Card/Card";
import { ConfirmModal } from "@/components/ConfirmModal/ConfirmModal";
import { db } from "@/db/database";
import { useEntries, useMedCatalogTypes } from "@/db/hooks";
import {
  createMedBrand,
  createMedDosage,
  createMedType,
  deleteMedBrand,
  deleteMedDosage,
  deleteMedType,
  updateMedBrand,
  updateMedDosage,
  updateMedType,
} from "@/db/operations";
import type {
  Entry,
  MedicationCatalogBrand,
  MedicationCatalogDosage,
  MedicationDoseUnit,
} from "@/types/metrics";
import styles from "@/features/medications/MedicationCatalog.module.css";

const DOSE_UNITS: MedicationDoseUnit[] = [
  "mg",
  "mcg",
  "g",
  "mL",
  "IU",
  "units",
  "tablets",
  "capsules",
  "puffs",
  "drops",
  "patches",
];

type EditingState =
  | { kind: "type"; id: string; name: string }
  | { kind: "brand"; id: string; name: string }
  | { kind: "dosage"; id: string; dose: string; unit: MedicationDoseUnit }
  | null;

type PendingDelete =
  | { kind: "type"; id: string; label: string; referenceCount: number }
  | { kind: "brand"; id: string; label: string; referenceCount: number }
  | { kind: "dosage"; id: string; label: string; referenceCount: number }
  | null;

interface MedicationEntrySnapshot {
  medicationType?: string;
  brand?: string;
  dose?: number;
  doseUnit?: string;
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

  const [editing, setEditing] = useState<EditingState>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete>(null);

  const [isAddingType, setIsAddingType] = useState(false);
  const [newTypeName, setNewTypeName] = useState("");

  const [addingBrandTypeId, setAddingBrandTypeId] = useState<string | null>(null);
  const [newBrandName, setNewBrandName] = useState("");

  const [addingDosageBrandId, setAddingDosageBrandId] = useState<string | null>(null);
  const [newDosageDose, setNewDosageDose] = useState("");
  const [newDosageUnit, setNewDosageUnit] = useState<MedicationDoseUnit>("mg");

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

  const handleAddType = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedName = newTypeName.trim();
    if (!normalizedName) {
      return;
    }

    await createMedType(normalizedName);
    setNewTypeName("");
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

    await createMedDosage(addingDosageBrandId, parsedDose, newDosageUnit);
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

    await updateMedDosage(editing.id, parsedDose, editing.unit);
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
    } else {
      await deleteMedDosage(pendingDelete.id);
    }

    setPendingDelete(null);
  };

  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <Link to="/settings" className={styles.backLink}>
          &larr; Back to Settings
        </Link>
        <h2 className={styles.title}>Manage Medications</h2>
        <p className={styles.subtitle}>
          Maintain your type, brand, and dosage catalog for quick medication logging.
        </p>
      </header>

      <div className={styles.typeList}>
        {types.length === 0 ? (
          <Card className={styles.emptyState}>
            <p className={styles.emptyText}>No medication types yet. Add your first type below.</p>
          </Card>
        ) : null}

        {types.map((type) => {
          const typeBrands = brandsByTypeId.get(type.id) ?? [];
          return (
            <Card key={type.id} className={styles.typeCard}>
              {editing?.kind === "type" && editing.id === type.id ? (
                <form className={styles.inlineForm} onSubmit={(event) => void handleSaveEdit(event)}>
                  <label className={styles.inlineLabel} htmlFor={`edit-type-${type.id}`}>
                    Type name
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
              )}

              <div className={styles.brandList}>
                {typeBrands.length === 0 ? (
                  <p className={styles.helperText}>No brands under this type yet.</p>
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
                                  <select
                                    id={`edit-unit-${dosage.id}`}
                                    className={styles.inlineSelect}
                                    value={editing.unit}
                                    onChange={(event) => {
                                      const nextUnit = event.target.value;
                                      if (isDoseUnit(nextUnit)) {
                                        setEditing({ ...editing, unit: nextUnit });
                                      }
                                    }}
                                  >
                                    {DOSE_UNITS.map((unit) => (
                                      <option key={unit} value={unit}>
                                        {unit}
                                      </option>
                                    ))}
                                  </select>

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
                          <select
                            id={`add-unit-${brand.id}`}
                            className={styles.inlineSelect}
                            value={newDosageUnit}
                            onChange={(event) => {
                              const nextUnit = event.target.value;
                              if (isDoseUnit(nextUnit)) {
                                setNewDosageUnit(nextUnit);
                              }
                            }}
                          >
                            {DOSE_UNITS.map((unit) => (
                              <option key={unit} value={unit}>
                                {unit}
                              </option>
                            ))}
                          </select>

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
              Medication type name
            </label>
            <input
              id="add-medication-type"
              className={styles.inlineInput}
              value={newTypeName}
              onChange={(event) => setNewTypeName(event.target.value)}
              autoFocus
            />
            <div className={styles.inlineActions}>
              <Button type="submit" variant="primary">
                Add type
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setIsAddingType(false);
                  setNewTypeName("");
                }}
              >
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <Button variant="secondary" onClick={() => setIsAddingType(true)}>
            + Add medication type
          </Button>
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
    medicationType:
      typeof record.medicationType === "string" ? record.medicationType : undefined,
    brand: typeof record.brand === "string" ? record.brand : undefined,
    dose:
      typeof normalizedDose === "number" && Number.isFinite(normalizedDose)
        ? normalizedDose
        : undefined,
    doseUnit: typeof record.doseUnit === "string" ? record.doseUnit : undefined,
  };
}

function countTypeReferences(entries: MedicationEntrySnapshot[], typeName: string): number {
  return entries.filter((entry) => entry.medicationType === typeName).length;
}

function countBrandReferences(entries: MedicationEntrySnapshot[], brandName: string): number {
  return entries.filter((entry) => entry.brand === brandName).length;
}

function countDosageReferences(
  entries: MedicationEntrySnapshot[],
  brandName: string,
  dose: number,
  unit: MedicationDoseUnit,
): number {
  return entries.filter(
    (entry) =>
      entry.brand === brandName && entry.dose === dose && entry.doseUnit === unit,
  ).length;
}

function buildDeleteDescription(pendingDelete: PendingDelete): string {
  if (!pendingDelete) {
    return "";
  }

  const warning =
    pendingDelete.referenceCount > 0
      ? ` Warning: ${pendingDelete.referenceCount} logged entr${
          pendingDelete.referenceCount === 1 ? "y references" : "ies reference"
        } this item by value.`
      : "";

  return `This removes the catalog item only. Existing logged entries are kept because entries store resolved values instead of catalog IDs.${warning}`;
}

function isDoseUnit(value: string): value is MedicationDoseUnit {
  return DOSE_UNITS.includes(value as MedicationDoseUnit);
}
