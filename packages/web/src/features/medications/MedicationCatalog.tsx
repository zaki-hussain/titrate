import { useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/Button/Button";
import { Card } from "@/components/Card/Card";
import { ConfirmModal } from "@/components/ConfirmModal/ConfirmModal";
import { DRUG_LIBRARY } from "@/data/drug-library";
import { useCustomDrugs, useEntries } from "@/db/hooks";
import { createCustomDrug, deleteCustomDrug } from "@/db/operations";
import type { Molecule, Phase, ReleaseType } from "@/types/metrics";
import styles from "@/features/medications/MedicationCatalog.module.css";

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

interface EditablePhase {
  id: string;
  fraction: string;
  tLagHr: string;
  kA: string;
}

interface PendingDelete {
  id: string;
  label: string;
  referenceCount: number;
}

export function MedicationCatalog() {
  const customDrugs = useCustomDrugs();
  const medicationEntries = useEntries("medication");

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
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);

  const sortedLibraryDrugs = useMemo(
    () =>
      DRUG_LIBRARY.slice().sort((left, right) => {
        if (left.molecule === right.molecule) {
          return left.name.localeCompare(right.name);
        }
        return left.molecule.localeCompare(right.molecule);
      }),
    [],
  );

  const sortedCustomDrugs = useMemo(
    () => customDrugs.slice().sort((left, right) => left.name.localeCompare(right.name)),
    [customDrugs],
  );

  const customDrugReferences = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of medicationEntries) {
      const drugId = getMedicationDrugId(entry.data);
      if (!drugId) {
        continue;
      }
      counts.set(drugId, (counts.get(drugId) ?? 0) + 1);
    }
    return counts;
  }, [medicationEntries]);

  const handleCreateCustomDrug = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCustomDrugError(null);

    const name = customDrugName.trim();
    if (!name) {
      setCustomDrugError("Enter a custom drug name.");
      return;
    }

    const tHalfHr = Number.parseFloat(customDrugHalfLife);
    if (!Number.isFinite(tHalfHr) || tHalfHr <= 0) {
      setCustomDrugError("Half-life must be a positive number.");
      return;
    }

    const tLagShiftHr = Number.parseFloat(customDrugFoodLag);
    if (!Number.isFinite(tLagShiftHr) || tLagShiftHr < 0) {
      setCustomDrugError("Food lag shift must be zero or greater.");
      return;
    }

    const kAMultiplier = Number.parseFloat(customDrugFoodKAMultiplier);
    if (!Number.isFinite(kAMultiplier) || kAMultiplier <= 0) {
      setCustomDrugError("Food kA multiplier must be greater than zero.");
      return;
    }

    const doses = parseDoseList(customDrugAvailableDoses);
    if (doses.length === 0) {
      setCustomDrugError("Add at least one dose strength (for example: 10, 20, 30).");
      return;
    }

    const phases = parsePhases(customDrugPhases);
    if (!phases) {
      setCustomDrugError("Each phase must have valid fraction, lag, and kA values.");
      return;
    }

    const phaseSum = phases.reduce((sum, phase) => sum + phase.fraction, 0);
    if (Math.abs(phaseSum - 1) > PHASE_SUM_TOLERANCE) {
      setCustomDrugError("Phase fractions must sum to exactly 1.0.");
      return;
    }

    await createCustomDrug({
      name,
      molecule: customDrugMolecule,
      releaseType: customDrugReleaseType,
      tHalfHr,
      phases,
      foodEffect: { tLagShiftHr, kAMultiplier },
      availableDoses: doses,
      notes: customDrugNotes.trim(),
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

  const confirmDeleteCustomDrug = async () => {
    if (!pendingDelete) {
      return;
    }
    await deleteCustomDrug(pendingDelete.id);
    setPendingDelete(null);
  };

  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <Link className={styles.backLink} to="/settings">
          Back to settings
        </Link>
        <h2 className={styles.title}>Manage drug profiles</h2>
        <p className={styles.subtitle}>
          Medication logging uses direct profile selection: choose a molecule, choose a
          formulation profile, and enter dose/time.
        </p>
      </header>

      <Card className={styles.libraryCard}>
        <h3 className={styles.sectionTitle}>Library profiles</h3>
        <p className={styles.helperText}>
          Built-in profiles are read-only and include PK metadata and available strengths.
        </p>
        <div className={styles.libraryGrid}>
          {sortedLibraryDrugs.map((drug) => (
            <article key={drug.id} className={styles.libraryDrug}>
              <strong className={styles.libraryDrugName}>{drug.name}</strong>
              <p className={styles.pkMetaText}>Molecule: {formatMoleculeLabel(drug.molecule)}</p>
              <p className={styles.pkMetaText}>
                Release: {formatReleaseTypeLabel(drug.releaseType)}
              </p>
              <p className={styles.pkMetaText}>Half-life: {drug.tHalfHr} h</p>
              <p className={styles.pkMetaText}>
                Doses: {drug.availableDoses.join(", ")}
                {" mg"}
              </p>
              <p className={styles.helperText}>{drug.notes}</p>
            </article>
          ))}
        </div>
      </Card>

      <Card className={styles.customDrugCard}>
        <h3 className={styles.sectionTitle}>Custom profiles</h3>
        {sortedCustomDrugs.length === 0 ? (
          <p className={styles.emptyState}>No custom drug profiles yet.</p>
        ) : (
          <div className={styles.customDrugList}>
            {sortedCustomDrugs.map((drug) => {
              const referenceCount = customDrugReferences.get(drug.id) ?? 0;
              return (
                <article key={drug.id} className={styles.customDrugItem}>
                  <div className={styles.itemRow}>
                    <strong className={styles.libraryDrugName}>{drug.name}</strong>
                    <div className={styles.itemActions}>
                      <button
                        type="button"
                        className={`${styles.actionButton} ${styles.actionDanger}`}
                        onClick={() =>
                          setPendingDelete({
                            id: drug.id,
                            label: drug.name,
                            referenceCount,
                          })
                        }
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                  <p className={styles.pkMetaText}>
                    Molecule: {formatMoleculeLabel(drug.molecule)}
                  </p>
                  <p className={styles.pkMetaText}>
                    Release: {formatReleaseTypeLabel(drug.releaseType)}
                  </p>
                  <p className={styles.pkMetaText}>Half-life: {drug.tHalfHr} h</p>
                  <p className={styles.pkMetaText}>
                    Food effect: +{drug.foodEffect.tLagShiftHr} h lag, kA ×
                    {drug.foodEffect.kAMultiplier}
                  </p>
                  <p className={styles.pkMetaText}>
                    Doses: {drug.availableDoses.join(", ")}
                    {" mg"}
                  </p>
                  <p className={styles.pkMetaText}>
                    Referenced by {referenceCount} medication{" "}
                    {referenceCount === 1 ? "entry" : "entries"}.
                  </p>
                  <p className={styles.helperText}>{drug.notes || "No notes."}</p>
                </article>
              );
            })}
          </div>
        )}
      </Card>

      <Card className={styles.addTypeCard}>
        <h3 className={styles.sectionTitle}>Create custom profile</h3>
        <form className={styles.inlineForm} onSubmit={(event) => void handleCreateCustomDrug(event)}>
          <label className={styles.inlineLabel} htmlFor="custom-drug-name">
            Profile name
          </label>
          <input
            id="custom-drug-name"
            className={styles.inlineInput}
            value={customDrugName}
            onChange={(event) => setCustomDrugName(event.target.value)}
            placeholder="Example: Generic methylphenidate IR"
            required
          />

          <label className={styles.inlineLabel} htmlFor="custom-drug-molecule">
            Molecule
          </label>
          <select
            id="custom-drug-molecule"
            className={styles.inlineSelect}
            value={customDrugMolecule}
            onChange={(event) => setCustomDrugMolecule(event.target.value as Molecule)}
          >
            {MOLECULE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {formatMoleculeLabel(option)}
              </option>
            ))}
          </select>

          <label className={styles.inlineLabel} htmlFor="custom-drug-release">
            Release type
          </label>
          <select
            id="custom-drug-release"
            className={styles.inlineSelect}
            value={customDrugReleaseType}
            onChange={(event) => setCustomDrugReleaseType(event.target.value as ReleaseType)}
          >
            {RELEASE_TYPE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {formatReleaseTypeLabel(option)}
              </option>
            ))}
          </select>

          <label className={styles.inlineLabel} htmlFor="custom-drug-half-life">
            Half-life (hours)
          </label>
          <input
            id="custom-drug-half-life"
            className={styles.inlineInput}
            type="number"
            value={customDrugHalfLife}
            onChange={(event) => setCustomDrugHalfLife(event.target.value)}
            min={0.01}
            step={0.01}
            required
          />

          <div className={styles.inlineUnitRow}>
            <div className={styles.inlineUnitInputWrap}>
              <label className={styles.inlineLabel} htmlFor="custom-drug-food-lag">
                Food lag shift (hours)
              </label>
              <input
                id="custom-drug-food-lag"
                className={styles.inlineInput}
                type="number"
                value={customDrugFoodLag}
                onChange={(event) => setCustomDrugFoodLag(event.target.value)}
                min={0}
                step={0.01}
                required
              />
            </div>
            <div className={styles.inlineUnitInputWrap}>
              <label className={styles.inlineLabel} htmlFor="custom-drug-food-ka">
                Food kA multiplier
              </label>
              <input
                id="custom-drug-food-ka"
                className={styles.inlineInput}
                type="number"
                value={customDrugFoodKAMultiplier}
                onChange={(event) => setCustomDrugFoodKAMultiplier(event.target.value)}
                min={0.01}
                step={0.01}
                required
              />
            </div>
          </div>

          <label className={styles.inlineLabel} htmlFor="custom-drug-doses">
            Available doses (mg, comma-separated)
          </label>
          <input
            id="custom-drug-doses"
            className={styles.inlineInput}
            value={customDrugAvailableDoses}
            onChange={(event) => setCustomDrugAvailableDoses(event.target.value)}
            placeholder="Example: 5, 10, 20"
            required
          />

          <div className={styles.phaseList}>
            {customDrugPhases.map((phase, index) => (
              <div key={phase.id} className={styles.phaseRow}>
                <p className={styles.phaseTitle}>Phase {index + 1}</p>
                <div className={styles.inlineUnitRow}>
                  <div className={styles.inlineUnitInputWrap}>
                    <label className={styles.inlineLabel} htmlFor={`phase-fraction-${phase.id}`}>
                      Fraction
                    </label>
                    <input
                      id={`phase-fraction-${phase.id}`}
                      className={styles.inlineInput}
                      type="number"
                      min={0}
                      max={1}
                      step={0.001}
                      value={phase.fraction}
                      onChange={(event) =>
                        setCustomDrugPhases((current) =>
                          current.map((item) =>
                            item.id === phase.id
                              ? { ...item, fraction: event.target.value }
                              : item,
                          ),
                        )
                      }
                    />
                  </div>
                  <div className={styles.inlineUnitInputWrap}>
                    <label className={styles.inlineLabel} htmlFor={`phase-lag-${phase.id}`}>
                      Lag (hours)
                    </label>
                    <input
                      id={`phase-lag-${phase.id}`}
                      className={styles.inlineInput}
                      type="number"
                      min={0}
                      step={0.01}
                      value={phase.tLagHr}
                      onChange={(event) =>
                        setCustomDrugPhases((current) =>
                          current.map((item) =>
                            item.id === phase.id
                              ? { ...item, tLagHr: event.target.value }
                              : item,
                          ),
                        )
                      }
                    />
                  </div>
                  <div className={styles.inlineUnitInputWrap}>
                    <label className={styles.inlineLabel} htmlFor={`phase-ka-${phase.id}`}>
                      kA (hr^-1)
                    </label>
                    <input
                      id={`phase-ka-${phase.id}`}
                      className={styles.inlineInput}
                      type="number"
                      min={0.001}
                      step={0.001}
                      value={phase.kA}
                      onChange={(event) =>
                        setCustomDrugPhases((current) =>
                          current.map((item) =>
                            item.id === phase.id ? { ...item, kA: event.target.value } : item,
                          ),
                        )
                      }
                    />
                  </div>
                </div>
                <div className={styles.inlineActions}>
                  <button
                    type="button"
                    className={`${styles.actionButton} ${styles.actionDanger}`}
                    disabled={customDrugPhases.length === 1}
                    onClick={() =>
                      setCustomDrugPhases((current) =>
                        current.length === 1
                          ? current
                          : current.filter((item) => item.id !== phase.id),
                      )
                    }
                  >
                    Remove phase
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className={styles.inlineActions}>
            <button
              type="button"
              className={styles.addNestedButton}
              onClick={() =>
                setCustomDrugPhases((current) => [...current, createEmptyPhase("0", "0", "1")])
              }
            >
              + Add phase
            </button>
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

          <Button type="submit">Create custom profile</Button>
        </form>
      </Card>

      <ConfirmModal
        open={Boolean(pendingDelete)}
        title="Delete custom profile?"
        description={
          pendingDelete
            ? buildCustomDrugDeleteSummary(pendingDelete.label, pendingDelete.referenceCount)
            : ""
        }
        confirmLabel="Delete"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void confirmDeleteCustomDrug()}
      />
    </section>
  );
}

function createEmptyPhase(
  fraction: string = "1",
  tLagHr: string = "0",
  kA: string = "1",
): EditablePhase {
  return {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    fraction,
    tLagHr,
    kA,
  };
}

function parseDoseList(rawValue: string): number[] {
  const parsed = rawValue
    .split(",")
    .map((value) => Number.parseFloat(value.trim()))
    .filter((value) => Number.isFinite(value) && value > 0);
  return Array.from(new Set(parsed)).sort((left, right) => left - right);
}

function parsePhases(phases: EditablePhase[]): Phase[] | null {
  const parsed: Phase[] = [];
  for (const phase of phases) {
    const fraction = Number.parseFloat(phase.fraction);
    const tLagHr = Number.parseFloat(phase.tLagHr);
    const kA = Number.parseFloat(phase.kA);
    if (
      !Number.isFinite(fraction) ||
      !Number.isFinite(tLagHr) ||
      !Number.isFinite(kA) ||
      fraction <= 0 ||
      tLagHr < 0 ||
      kA <= 0
    ) {
      return null;
    }
    parsed.push({ fraction, tLagHr, kA });
  }
  return parsed;
}

function formatMoleculeLabel(molecule: string): string {
  return molecule
    .split("_")
    .map((part) => `${part.slice(0, 1).toUpperCase()}${part.slice(1)}`)
    .join(" ");
}

function formatReleaseTypeLabel(releaseType: ReleaseType): string {
  switch (releaseType) {
    case "ir":
      return "Immediate release";
    case "xr_biphasic":
      return "Extended release (biphasic)";
    case "xr_oros":
      return "Extended release (OROS)";
    case "xr_prodrug":
      return "Extended release (prodrug)";
    case "xr_custom":
      return "Extended release (custom)";
    default:
      return releaseType;
  }
}

function getMedicationDrugId(data: Record<string, unknown>): string | null {
  return typeof data.drugId === "string" && data.drugId ? data.drugId : null;
}

function buildCustomDrugDeleteSummary(label: string, referenceCount: number): string {
  return (
    `Delete custom profile "${label}"? ` +
    `This profile is currently referenced by ${referenceCount} medication ` +
    `${referenceCount === 1 ? "entry" : "entries"}. Existing entries are preserved because ` +
    `they store resolved medication text values.`
  );
}
