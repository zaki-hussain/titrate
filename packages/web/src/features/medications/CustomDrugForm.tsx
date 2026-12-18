import { useState, type FormEvent } from "react";
import { Plus, X } from "lucide-react";
import {
  Button,
  Field,
  FieldRow,
  IconButton,
  Input,
  Select,
  Textarea,
} from "@/components/ui";
import { createCustomDrug } from "@/db/operations";
import { formatMoleculeLabel, formatReleaseTypeLabel } from "./medication";
import type { Molecule, Phase, ReleaseType } from "@/types/metrics";
import styles from "./CustomDrugForm.module.css";

const PHASE_SUM_TOLERANCE = 1e-6;

const MOLECULE_OPTIONS: Molecule[] = [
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

const RELEASE_TYPE_OPTIONS: ReleaseType[] = [
  "ir",
  "xr_biphasic",
  "xr_oros",
  "xr_prodrug",
  "xr_custom",
];

interface EditablePhase {
  key: string;
  fraction: string;
  tLagHr: string;
  kA: string;
}

interface CustomDrugFormProps {
  onSaved: () => void;
  onCancel: () => void;
}

/**
 * Creates a drug profile for a formulation the library does not cover.
 *
 * The absorption phases are the part that needs care: each phase is a portion
 * of the dose released at its own delay and rate, and the fractions must add
 * up to the whole dose.
 */
export function CustomDrugForm({ onSaved, onCancel }: CustomDrugFormProps) {
  const [name, setName] = useState("");
  const [molecule, setMolecule] = useState<Molecule>("methylphenidate");
  const [releaseType, setReleaseType] = useState<ReleaseType>("ir");
  const [halfLife, setHalfLife] = useState("");
  const [foodLag, setFoodLag] = useState("0");
  const [foodKa, setFoodKa] = useState("1");
  const [doses, setDoses] = useState("");
  const [notes, setNotes] = useState("");
  const [phases, setPhases] = useState<EditablePhase[]>([
    { key: "phase-1", fraction: "1", tLagHr: "0.25", kA: "1.1" },
  ]);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const phaseSum = phases.reduce(
    (sum, phase) => sum + (Number.parseFloat(phase.fraction) || 0),
    0,
  );

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Enter a name.");
      return;
    }

    const tHalfHr = Number.parseFloat(halfLife);
    if (!Number.isFinite(tHalfHr) || tHalfHr <= 0) {
      setError("Half-life must be greater than zero.");
      return;
    }

    const tLagShiftHr = Number.parseFloat(foodLag);
    const kAMultiplier = Number.parseFloat(foodKa);
    if (!Number.isFinite(tLagShiftHr) || tLagShiftHr < 0) {
      setError("Food delay cannot be negative.");
      return;
    }
    if (!Number.isFinite(kAMultiplier) || kAMultiplier <= 0) {
      setError("Food absorption factor must be greater than zero.");
      return;
    }

    const availableDoses = parseDoses(doses);
    if (availableDoses.length === 0) {
      setError("Add at least one dose strength, for example 10, 20, 30.");
      return;
    }

    const parsedPhases = parsePhases(phases);
    if (!parsedPhases) {
      setError("Every phase needs a fraction, delay and rate above zero.");
      return;
    }
    if (Math.abs(phaseSum - 1) > PHASE_SUM_TOLERANCE) {
      setError(`Phase fractions must add up to 1. They currently add up to ${phaseSum.toFixed(2)}.`);
      return;
    }

    try {
      setIsSaving(true);
      await createCustomDrug({
        name: trimmedName,
        molecule,
        releaseType,
        tHalfHr,
        phases: parsedPhases,
        foodEffect: { tLagShiftHr, kAMultiplier },
        availableDoses,
        notes: notes.trim(),
      });
      onSaved();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={(event) => void handleSubmit(event)}>
      <Input
        label="Name"
        value={name}
        onChange={setName}
        placeholder="Generic methylphenidate IR"
      />

      <FieldRow>
        <Select
          label="Molecule"
          value={molecule}
          onChange={(value) => setMolecule(value as Molecule)}
          options={MOLECULE_OPTIONS.map((option) => ({
            value: option,
            label: formatMoleculeLabel(option),
          }))}
        />
        <Select
          label="Release"
          value={releaseType}
          onChange={(value) => setReleaseType(value as ReleaseType)}
          options={RELEASE_TYPE_OPTIONS.map((option) => ({
            value: option,
            label: formatReleaseTypeLabel(option),
          }))}
        />
      </FieldRow>

      <FieldRow>
        <Input
          label="Half-life"
          hint="hours"
          type="number"
          inputMode="decimal"
          min={0.01}
          step="any"
          value={halfLife}
          onChange={setHalfLife}
        />
        <Input
          label="Dose strengths"
          hint="mg, comma separated"
          value={doses}
          onChange={setDoses}
          placeholder="10, 20, 30"
        />
      </FieldRow>

      <Field
        label="Absorption phases"
        hint={`fractions add to ${phaseSum.toFixed(2)}`}
      >
        <div className={styles.phases}>
          {phases.map((phase, index) => (
            <div key={phase.key} className={styles.phase}>
              <div className={styles.phaseHead}>
                <span className={styles.phaseTitle}>Phase {index + 1}</span>
                <IconButton
                  label={`Remove phase ${index + 1}`}
                  size="sm"
                  disabled={phases.length === 1}
                  onClick={() =>
                    setPhases((current) =>
                      current.filter((item) => item.key !== phase.key),
                    )
                  }
                >
                  <X size={15} aria-hidden="true" />
                </IconButton>
              </div>
              <div className={styles.phaseGrid}>
                {(
                  [
                    { field: "fraction", label: "Fraction", step: 0.01 },
                    { field: "tLagHr", label: "Delay (h)", step: 0.05 },
                    { field: "kA", label: "Rate (1/h)", step: 0.05 },
                  ] as const
                ).map(({ field, label, step }) => (
                  <label key={field} className={styles.phaseField}>
                    <span className={styles.phaseLabel}>{label}</span>
                    <input
                      className={styles.phaseInput}
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step={step}
                      value={phase[field]}
                      onChange={(event) =>
                        setPhases((current) =>
                          current.map((item) =>
                            item.key === phase.key
                              ? { ...item, [field]: event.target.value }
                              : item,
                          ),
                        )
                      }
                    />
                  </label>
                ))}
              </div>
            </div>
          ))}
          <Button
            variant="secondary"
            size="sm"
            icon={<Plus size={15} />}
            onClick={() =>
              setPhases((current) => [
                ...current,
                {
                  key: `phase-${current.length + 1}-${Date.now()}`,
                  fraction: "0",
                  tLagHr: "3",
                  kA: "1",
                },
              ])
            }
          >
            Add phase
          </Button>
        </div>
      </Field>

      <FieldRow>
        <Input
          label="Food delay"
          hint="extra hours"
          type="number"
          inputMode="decimal"
          min={0}
          step="any"
          value={foodLag}
          onChange={setFoodLag}
        />
        <Input
          label="Food rate factor"
          hint="1 = no change"
          type="number"
          inputMode="decimal"
          min={0.01}
          step="any"
          value={foodKa}
          onChange={setFoodKa}
        />
      </FieldRow>

      <Textarea
        label="Notes"
        hint="optional"
        value={notes}
        onChange={setNotes}
        rows={2}
      />

      {error ? <p className={styles.error}>{error}</p> : null}

      <div className={styles.actions}>
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSaving}>
          {isSaving ? "Saving…" : "Create profile"}
        </Button>
      </div>
    </form>
  );
}

function parseDoses(raw: string): number[] {
  const values = raw
    .split(",")
    .map((part) => Number.parseFloat(part.trim()))
    .filter((value) => Number.isFinite(value) && value > 0);
  return [...new Set(values)].sort((left, right) => left - right);
}

function parsePhases(phases: EditablePhase[]): Phase[] | null {
  const parsed: Phase[] = [];

  for (const phase of phases) {
    const fraction = Number.parseFloat(phase.fraction);
    const tLagHr = Number.parseFloat(phase.tLagHr);
    const kA = Number.parseFloat(phase.kA);

    if (
      !Number.isFinite(fraction) ||
      fraction <= 0 ||
      !Number.isFinite(tLagHr) ||
      tLagHr < 0 ||
      !Number.isFinite(kA) ||
      kA <= 0
    ) {
      return null;
    }

    parsed.push({ fraction, tLagHr, kA });
  }

  return parsed;
}
