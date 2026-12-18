import { Input, Select } from "@/components/ui";
import type { HeightDisplayUnit } from "@/features/settings/measurement";
import {
  MED_DOSE_UNIT_OPTIONS,
  isBloodPressureArm,
  isBloodPressurePosition,
  isHeightSource,
  isMedicationDoseUnit,
} from "@/pages/entryDetail/values";
import type {
  BloodPressureArm,
  BloodPressurePosition,
  HeightSource,
  MedicationDoseUnit,
} from "@/types/metrics";
import styles from "@/pages/EntryDetailPage.module.css";

const BP_ARM_OPTIONS = [
  { value: "", label: "Not set" },
  { value: "left", label: "Left" },
  { value: "right", label: "Right" },
];

const BP_POSITION_OPTIONS = [
  { value: "", label: "Not set" },
  { value: "sitting", label: "Sitting" },
  { value: "standing", label: "Standing" },
  { value: "lying", label: "Lying" },
];

const HEIGHT_SOURCE_OPTIONS = [
  { value: "manual", label: "Manual" },
  { value: "api", label: "API" },
  { value: "device", label: "Device" },
];

export interface MedicationEditState {
  drugName: string;
  brand: string;
  dose: string;
  doseUnit: MedicationDoseUnit;
  occurredAt: string;
  notes: string;
}

export interface BloodPressureEditState {
  systolic: string;
  diastolic: string;
  pulse: string;
  source: string;
  arm: "" | BloodPressureArm;
  position: "" | BloodPressurePosition;
  occurredAt: string;
  notes: string;
}

export interface HeartRateEditState {
  bpm: string;
  source: string;
  occurredAt: string;
  notes: string;
}

export interface WeightEditState {
  value: string;
  source: string;
  occurredAt: string;
  notes: string;
}

export interface HeightEditState {
  feet: string;
  inches: string;
  cm: string;
  displayUnit: HeightDisplayUnit;
  source: HeightSource;
  occurredAt: string;
  notes: string;
}

export interface NoteEditState {
  text: string;
  tags: string;
  occurredAt: string;
}

export type EditState =
  | { kind: "medication"; value: MedicationEditState }
  | { kind: "blood-pressure"; value: BloodPressureEditState }
  | { kind: "heart-rate"; value: HeartRateEditState }
  | { kind: "weight"; value: WeightEditState }
  | { kind: "height"; value: HeightEditState }
  | { kind: "note"; value: NoteEditState };

interface MedicationEditFieldsProps {
  value: MedicationEditState;
  onChange: (value: MedicationEditState) => void;
}

export function MedicationEditFields({ value, onChange }: MedicationEditFieldsProps) {
  return (
    <div className={styles.formFields}>
      <Input
        label="Molecule"
        value={value.drugName}
        onChange={(next) => onChange({ ...value, drugName: next })}
      />
      <Input
        label="Formulation"
        value={value.brand}
        onChange={(next) => onChange({ ...value, brand: next })}
      />
      <Input
        label="Dose"
        type="number"
        value={value.dose}
        onChange={(next) => onChange({ ...value, dose: next })}
        min={0}
        step={0.01}
      />
      <Select
        label="Dose unit"
        value={value.doseUnit}
        onChange={(next) => {
          if (isMedicationDoseUnit(next)) {
            onChange({ ...value, doseUnit: next });
          }
        }}
        options={MED_DOSE_UNIT_OPTIONS}
      />
      <Input
        label="Time"
        type="datetime-local"
        value={value.occurredAt}
        onChange={(next) => onChange({ ...value, occurredAt: next })}
      />
      <div className={styles.notesField}>
        <label className={styles.notesLabel} htmlFor="edit-medication-notes">
          Notes
        </label>
        <textarea
          id="edit-medication-notes"
          className={styles.notesInput}
          value={value.notes}
          onChange={(event) => onChange({ ...value, notes: event.target.value })}
          rows={3}
        />
      </div>
    </div>
  );
}


interface BloodPressureEditFieldsProps {
  value: BloodPressureEditState;
  onChange: (value: BloodPressureEditState) => void;
  suggestions: string[];
}

export function BloodPressureEditFields({
  value,
  onChange,
  suggestions,
}: BloodPressureEditFieldsProps) {
  return (
    <div className={styles.formFields}>
      <Input
        label="Systolic"
        type="number"
        value={value.systolic}
        onChange={(next) => onChange({ ...value, systolic: next })}
        min={1}
        step={1}
      />
      <Input
        label="Diastolic"
        type="number"
        value={value.diastolic}
        onChange={(next) => onChange({ ...value, diastolic: next })}
        min={1}
        step={1}
      />
      <Input
        label="Pulse"
        type="number"
        value={value.pulse}
        onChange={(next) => onChange({ ...value, pulse: next })}
        min={1}
        step={1}
      />
      <Input
        label="Source"
        hint="optional"
        value={value.source}
        onChange={(next) => onChange({ ...value, source: next })}
        placeholder="Cuff or device"
        suggestions={suggestions}
        autoComplete="off"
      />
      <Select
        label="Arm"
        value={value.arm}
        onChange={(next) =>
          onChange({ ...value, arm: isBloodPressureArm(next) ? next : "" })
        }
        options={BP_ARM_OPTIONS}
      />
      <Select
        label="Position"
        value={value.position}
        onChange={(next) =>
          onChange({
            ...value,
            position: isBloodPressurePosition(next) ? next : "",
          })
        }
        options={BP_POSITION_OPTIONS}
      />
      <Input
        label="Time"
        type="datetime-local"
        value={value.occurredAt}
        onChange={(next) => onChange({ ...value, occurredAt: next })}
      />
      <div className={styles.notesField}>
        <label className={styles.notesLabel} htmlFor="edit-bp-notes">
          Notes
        </label>
        <textarea
          id="edit-bp-notes"
          className={styles.notesInput}
          value={value.notes}
          onChange={(event) => onChange({ ...value, notes: event.target.value })}
          rows={3}
        />
      </div>
    </div>
  );
}

interface HeartRateEditFieldsProps {
  value: HeartRateEditState;
  onChange: (value: HeartRateEditState) => void;
  suggestions: string[];
}

export function HeartRateEditFields({
  value,
  onChange,
  suggestions,
}: HeartRateEditFieldsProps) {
  return (
    <div className={styles.formFields}>
      <Input
        label="Heart rate"
        type="number"
        value={value.bpm}
        onChange={(next) => onChange({ ...value, bpm: next })}
        min={1}
        step={1}
      />
      <Input
        label="Source"
        hint="optional"
        value={value.source}
        onChange={(next) => onChange({ ...value, source: next })}
        placeholder="Device or method"
        suggestions={suggestions}
        autoComplete="off"
      />
      <Input
        label="Time"
        type="datetime-local"
        value={value.occurredAt}
        onChange={(next) => onChange({ ...value, occurredAt: next })}
      />
      <div className={styles.notesField}>
        <label className={styles.notesLabel} htmlFor="edit-heart-rate-notes">
          Notes
        </label>
        <textarea
          id="edit-heart-rate-notes"
          className={styles.notesInput}
          value={value.notes}
          onChange={(event) => onChange({ ...value, notes: event.target.value })}
          rows={3}
        />
      </div>
    </div>
  );
}

interface WeightEditFieldsProps {
  value: WeightEditState;
  onChange: (value: WeightEditState) => void;
  suggestions: string[];
}

export function WeightEditFields({ value, onChange, suggestions }: WeightEditFieldsProps) {
  return (
    <div className={styles.formFields}>
      <Input
        label="Weight"
        type="number"
        value={value.value}
        onChange={(next) => onChange({ ...value, value: next })}
        min={0}
        step={0.01}
      />
      <Input
        label="Source"
        hint="optional"
        value={value.source}
        onChange={(next) => onChange({ ...value, source: next })}
        placeholder="Scale or device"
        suggestions={suggestions}
        autoComplete="off"
      />
      <Input
        label="Time"
        type="datetime-local"
        value={value.occurredAt}
        onChange={(next) => onChange({ ...value, occurredAt: next })}
      />
      <div className={styles.notesField}>
        <label className={styles.notesLabel} htmlFor="edit-weight-notes">
          Notes
        </label>
        <textarea
          id="edit-weight-notes"
          className={styles.notesInput}
          value={value.notes}
          onChange={(event) => onChange({ ...value, notes: event.target.value })}
          rows={3}
        />
      </div>
    </div>
  );
}

interface HeightEditFieldsProps {
  value: HeightEditState;
  onChange: (value: HeightEditState) => void;
}

export function HeightEditFields({ value, onChange }: HeightEditFieldsProps) {
  const isFeetInches = value.displayUnit === "ft_in";

  return (
    <div className={styles.formFields}>
      {isFeetInches ? (
        <div className={styles.rowColumns}>
          <Input
            label="Feet"
            type="number"
            value={value.feet}
            onChange={(next) => onChange({ ...value, feet: next })}
            min={0}
            step={1}
            inputMode="numeric"
          />
          <Input
            label="Inches"
            type="number"
            value={value.inches}
            onChange={(next) => onChange({ ...value, inches: next })}
            min={0}
            step={1}
            inputMode="numeric"
          />
        </div>
      ) : (
        <Input
          label="Height (cm)"
          type="number"
          value={value.cm}
          onChange={(next) => onChange({ ...value, cm: next })}
          min={0}
          step={0.01}
        />
      )}
      <Select
        label="Source"
        value={value.source}
        onChange={(next) => {
          if (isHeightSource(next)) {
            onChange({ ...value, source: next });
          }
        }}
        options={HEIGHT_SOURCE_OPTIONS}
      />
      <Input
        label="Time"
        type="datetime-local"
        value={value.occurredAt}
        onChange={(next) => onChange({ ...value, occurredAt: next })}
      />
      <div className={styles.notesField}>
        <label className={styles.notesLabel} htmlFor="edit-height-notes">
          Notes
        </label>
        <textarea
          id="edit-height-notes"
          className={styles.notesInput}
          value={value.notes}
          onChange={(event) => onChange({ ...value, notes: event.target.value })}
          rows={3}
        />
      </div>
    </div>
  );
}

interface NoteEditFieldsProps {
  value: NoteEditState;
  onChange: (value: NoteEditState) => void;
}

export function NoteEditFields({ value, onChange }: NoteEditFieldsProps) {
  return (
    <div className={styles.formFields}>
      <div className={styles.notesField}>
        <label className={styles.notesLabel} htmlFor="edit-note-text">
          Text
        </label>
        <textarea
          id="edit-note-text"
          className={styles.notesInput}
          value={value.text}
          onChange={(event) => onChange({ ...value, text: event.target.value })}
          rows={4}
        />
      </div>
      <Input
        label="Tags (comma-separated)"
        value={value.tags}
        onChange={(next) => onChange({ ...value, tags: next })}
      />
      <Input
        label="Time"
        type="datetime-local"
        value={value.occurredAt}
        onChange={(next) => onChange({ ...value, occurredAt: next })}
      />
    </div>
  );
}
