import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button, ConfirmDialog, Input, PageHeader, Select } from "@/components/ui";
import { useEntry, useGlobalUnits, useMeasurementSources } from "@/db/hooks";
import {
  createEntry,
  deleteEntry,
  removePulseLink,
  syncBloodPressurePulseFromHeartRate,
  updateEntry,
} from "@/db/operations";
import {
  convertWeightValue,
  formatHeightFromInches,
  formatWeightForUnit,
  parseHeightInputToInches,
  type HeightDisplayUnit,
} from "@/features/settings/measurement";
import type {
  BloodPressureArm,
  BloodPressurePosition,
  Entry,
  HeightSource,
  MedicationDoseUnit,
} from "@/types/metrics";
import { normalizeSourceInput } from "@/utils/sources";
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

interface MedicationEditState {
  drugName: string;
  brand: string;
  dose: string;
  doseUnit: MedicationDoseUnit;
  occurredAt: string;
  notes: string;
}

interface BloodPressureEditState {
  systolic: string;
  diastolic: string;
  pulse: string;
  source: string;
  arm: "" | BloodPressureArm;
  position: "" | BloodPressurePosition;
  occurredAt: string;
  notes: string;
}

interface HeartRateEditState {
  bpm: string;
  source: string;
  occurredAt: string;
  notes: string;
}

interface WeightEditState {
  value: string;
  source: string;
  occurredAt: string;
  notes: string;
}

interface HeightEditState {
  feet: string;
  inches: string;
  cm: string;
  displayUnit: HeightDisplayUnit;
  source: HeightSource;
  occurredAt: string;
  notes: string;
}

interface NoteEditState {
  text: string;
  tags: string;
  occurredAt: string;
}

type EditState =
  | { kind: "medication"; value: MedicationEditState }
  | { kind: "blood-pressure"; value: BloodPressureEditState }
  | { kind: "heart-rate"; value: HeartRateEditState }
  | { kind: "weight"; value: WeightEditState }
  | { kind: "height"; value: HeightEditState }
  | { kind: "note"; value: NoteEditState };

const ENTRY_TYPE_LABEL: Record<Entry["type"], string> = {
  medication: "Dose",
  "blood-pressure": "Blood pressure",
  "heart-rate": "Heart rate",
  weight: "Weight",
  height: "Height",
  meal: "Meal",
  note: "Note",
  "cognitive-test": "Cognitive test",
};

export function EntryDetailPage() {
  const navigate = useNavigate();
  const { id = "" } = useParams();
  const entry = useEntry(id);
  const globalUnits = useGlobalUnits();
  const measurementSources = useMeasurementSources();

  const [isEditing, setIsEditing] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [editState, setEditState] = useState<EditState | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  if (!entry) {
    return (
      <section className={styles.page}>
        <button type="button" className={styles.backButton} onClick={() => navigate(-1)}>
          <ArrowLeft size={18} aria-hidden="true" />
          <span>Back</span>
        </button>
        <p className={styles.emptyText}>Entry not found.</p>
      </section>
    );
  }

  const startEditing = () => {
    if (entry.type === "medication") {
      const record = entry.data as Record<string, unknown>;
      setEditState({
        kind: "medication",
        value: {
          drugName: getMedicationDrugName(record),
          brand: typeof record.brand === "string" ? record.brand : "",
          dose:
            typeof record.dose === "number"
              ? String(record.dose)
              : typeof record.dose === "string"
                ? record.dose
                : "",
          doseUnit: isMedicationDoseUnit(record.doseUnit) ? record.doseUnit : "mg",
          occurredAt: toDateTimeLocalString(new Date(entry.occurredAt)),
          notes: typeof record.notes === "string" ? record.notes : "",
        },
      });
    } else if (entry.type === "blood-pressure") {
      const record = entry.data as Record<string, unknown>;
      setEditState({
        kind: "blood-pressure",
        value: {
          systolic:
            typeof record.systolic === "number" ? String(record.systolic) : "",
          diastolic:
            typeof record.diastolic === "number" ? String(record.diastolic) : "",
          pulse: typeof record.pulse === "number" ? String(record.pulse) : "",
          source: normalizeSourceInput(getString(record.source)) ?? "",
          arm: isBloodPressureArm(record.arm) ? record.arm : "",
          position: isBloodPressurePosition(record.position) ? record.position : "",
          occurredAt: toDateTimeLocalString(new Date(entry.occurredAt)),
          notes: typeof record.notes === "string" ? record.notes : "",
        },
      });
    } else if (entry.type === "heart-rate") {
      const record = entry.data as Record<string, unknown>;
      setEditState({
        kind: "heart-rate",
        value: {
          bpm: typeof record.bpm === "number" ? String(record.bpm) : getDisplayValue(record.bpm),
          source: normalizeSourceInput(getString(record.source)) ?? "",
          occurredAt: toDateTimeLocalString(new Date(entry.occurredAt)),
          notes: typeof record.notes === "string" ? record.notes : "",
        },
      });
    } else if (entry.type === "weight") {
      const record = entry.data as Record<string, unknown>;
      const value = asNumber(record.value);
      const unit = asWeightUnit(record.unit);
      setEditState({
        kind: "weight",
        value: {
          value:
            value !== undefined && unit
              ? formatWeightForUnit(value, unit, globalUnits.weightUnit)
              : "",
          source: normalizeSourceInput(getString(record.source)) ?? "",
          occurredAt: toDateTimeLocalString(new Date(entry.occurredAt)),
          notes: typeof record.notes === "string" ? record.notes : "",
        },
      });
    } else if (entry.type === "height") {
      const record = entry.data as Record<string, unknown>;
      const storedInches = asNumber(record.value);
      const displayUnit = globalUnits.heightUnit;
      const feet = storedInches !== undefined ? String(Math.floor(storedInches / 12)) : "";
      const inches = storedInches !== undefined ? String(storedInches % 12) : "";
      const cm =
        storedInches !== undefined ? trimZeros((storedInches * 2.54).toFixed(2)) : "";
      setEditState({
        kind: "height",
        value: {
          feet,
          inches,
          cm,
          displayUnit,
          source: isHeightSource(record.source) ? record.source : "manual",
          occurredAt: toDateTimeLocalString(new Date(entry.occurredAt)),
          notes: typeof record.notes === "string" ? record.notes : "",
        },
      });
    } else if (entry.type === "note") {
      const record = entry.data as Record<string, unknown>;
      setEditState({
        kind: "note",
        value: {
          text: typeof record.text === "string" ? record.text : "",
          tags: joinTags(record.tags),
          occurredAt: toDateTimeLocalString(new Date(entry.occurredAt)),
        },
      });
    } else {
      return;
    }

    setIsEditing(true);
  };

  const cancelEditing = () => {
    setIsEditing(false);
    setEditState(null);
  };

  const saveEdit = async () => {
    if (!editState) {
      return;
    }

    const occurredAtTimestamp = new Date(editState.value.occurredAt).getTime();
    if (!Number.isFinite(occurredAtTimestamp)) {
      return;
    }

    try {
      setIsSaving(true);
      if (editState.kind === "medication") {
        const dose = Number.parseFloat(editState.value.dose);
        if (!Number.isFinite(dose) || dose <= 0) {
          return;
        }

        await updateEntry(entry.id, {
          occurredAt: occurredAtTimestamp,
          data: {
            drugName: editState.value.drugName.trim(),
            brand: editState.value.brand.trim(),
            dose,
            doseUnit: editState.value.doseUnit,
            notes: editState.value.notes.trim() || undefined,
          },
        });
      } else if (editState.kind === "blood-pressure") {
        const systolic = Number.parseInt(editState.value.systolic, 10);
        const diastolic = Number.parseInt(editState.value.diastolic, 10);
        const pulse = editState.value.pulse
          ? Number.parseInt(editState.value.pulse, 10)
          : undefined;
        const source = normalizeSourceInput(editState.value.source);
        if (
          !Number.isFinite(systolic) ||
          !Number.isFinite(diastolic) ||
          systolic <= 0 ||
          diastolic <= 0
        ) {
          return;
        }

        const existingPulseEntryId =
          entry.type === "blood-pressure"
            ? getString((entry.data as Record<string, unknown>).pulseEntryId)
            : "";
        const hasPulse = Number.isFinite(pulse ?? Number.NaN) && (pulse ?? 0) > 0;
        let nextPulseEntryId = existingPulseEntryId;

        if (hasPulse && typeof pulse === "number") {
          if (nextPulseEntryId) {
            await updateEntry(nextPulseEntryId, {
              occurredAt: occurredAtTimestamp,
              data: {
                bpm: pulse,
                source,
              },
            });
          } else {
            const heartRateEntry = await createEntry({
              type: "heart-rate",
              occurredAt: occurredAtTimestamp,
              data: {
                bpm: pulse,
                source,
              },
            });
            nextPulseEntryId = heartRateEntry.id;
          }
        }

        if (!hasPulse && nextPulseEntryId) {
          await removePulseLink(nextPulseEntryId);
          await deleteEntry(nextPulseEntryId);
          nextPulseEntryId = "";
        }

        await updateEntry(entry.id, {
          occurredAt: occurredAtTimestamp,
          data: {
            systolic,
            diastolic,
            pulse: hasPulse && typeof pulse === "number" ? pulse : undefined,
            pulseEntryId: nextPulseEntryId || undefined,
            source,
            arm: editState.value.arm || undefined,
            position: editState.value.position || undefined,
            notes: editState.value.notes.trim() || undefined,
          },
        });
      } else if (editState.kind === "heart-rate") {
        const bpm = Number.parseInt(editState.value.bpm, 10);
        const source = normalizeSourceInput(editState.value.source);
        if (!Number.isFinite(bpm) || bpm <= 0) {
          return;
        }

        await updateEntry(entry.id, {
          occurredAt: occurredAtTimestamp,
          data: {
            bpm,
            source,
            notes: editState.value.notes.trim() || undefined,
          },
        });
        await syncBloodPressurePulseFromHeartRate(entry.id, {
          bpm,
          source: source ?? null,
          occurredAt: occurredAtTimestamp,
        });
      } else if (editState.kind === "weight") {
        const displayedValue = Number.parseFloat(editState.value.value);
        if (!Number.isFinite(displayedValue) || displayedValue <= 0) {
          return;
        }
        const value = convertWeightValue(
          displayedValue,
          globalUnits.weightUnit,
          "kg",
        );
        if (!Number.isFinite(value) || value <= 0) {
          return;
        }

        await updateEntry(entry.id, {
          occurredAt: occurredAtTimestamp,
          data: {
            value,
            unit: "kg",
            source: normalizeSourceInput(editState.value.source),
            notes: editState.value.notes.trim() || undefined,
          },
        });
      } else if (editState.kind === "height") {
        const value = parseHeightInputToInches({
          unit: editState.value.displayUnit,
          feet: editState.value.feet,
          inches: editState.value.inches,
          cm: editState.value.cm,
        });
        if (value === undefined) {
          return;
        }

        await updateEntry(entry.id, {
          occurredAt: occurredAtTimestamp,
          data: {
            value,
            source: editState.value.source,
            notes: editState.value.notes.trim() || undefined,
          },
        });
      } else {
        const text = editState.value.text.trim();
        if (!text) {
          return;
        }

        const tags = parseTags(editState.value.tags);
        await updateEntry(entry.id, {
          occurredAt: occurredAtTimestamp,
          data: {
            text,
            tags: tags.length > 0 ? tags : undefined,
          },
        });
      }

      setIsEditing(false);
      setEditState(null);
    } finally {
      setIsSaving(false);
    }
  };

  const confirmDelete = async () => {
    try {
      setIsDeleting(true);
      if (entry.type === "blood-pressure") {
        const pulseEntryId = getString((entry.data as Record<string, unknown>).pulseEntryId);
        if (pulseEntryId) {
          await removePulseLink(pulseEntryId);
          await deleteEntry(pulseEntryId);
        }
      }
      if (entry.type === "heart-rate") {
        await removePulseLink(entry.id);
      }
      await deleteEntry(entry.id);
      navigate("/history");
    } finally {
      setIsDeleting(false);
      setShowDeleteModal(false);
    }
  };

  return (
    <section className={styles.page}>
      <PageHeader
        title={ENTRY_TYPE_LABEL[entry.type]}
        meta={formatDateTime(entry.occurredAt)}
        onBack={() => navigate(-1)}
      />

      {!isEditing ? (
        <div className={styles.readOnly}>
          {renderReadOnlyFields(entry, globalUnits)}
          <div className={styles.timestampRows}>
            <div className={styles.row}>
              <span className={styles.rowLabel}>Time</span>
              <span className={styles.rowValue}>{formatDateTime(entry.occurredAt)}</span>
            </div>
            {entry.createdAt !== entry.occurredAt ? (
              <div className={styles.row}>
                <span className={styles.rowLabel}>Logged</span>
                <span className={styles.rowValue}>{formatDateTime(entry.createdAt)}</span>
              </div>
            ) : null}
          </div>
          <div className={styles.actions}>
            <Button variant="secondary" onClick={startEditing}>
              Edit
            </Button>
            <Button variant="ghost" onClick={() => setShowDeleteModal(true)}>
              Delete
            </Button>
          </div>
        </div>
      ) : (
        <div className={styles.editMode}>
          {editState?.kind === "medication" ? (
            <MedicationEditFields
              value={editState.value}
              onChange={(value) => setEditState({ kind: "medication", value })}
            />
          ) : null}
          {editState?.kind === "blood-pressure" ? (
            <BloodPressureEditFields
              value={editState.value}
              onChange={(value) => setEditState({ kind: "blood-pressure", value })}
              suggestions={measurementSources}
            />
          ) : null}
          {editState?.kind === "heart-rate" ? (
            <HeartRateEditFields
              value={editState.value}
              onChange={(value) => setEditState({ kind: "heart-rate", value })}
              suggestions={measurementSources}
            />
          ) : null}
          {editState?.kind === "weight" ? (
            <WeightEditFields
              value={editState.value}
              onChange={(value) => setEditState({ kind: "weight", value })}
              suggestions={measurementSources}
            />
          ) : null}
          {editState?.kind === "height" ? (
            <HeightEditFields
              value={editState.value}
              onChange={(value) => setEditState({ kind: "height", value })}
            />
          ) : null}
          {editState?.kind === "note" ? (
            <NoteEditFields
              value={editState.value}
              onChange={(value) => setEditState({ kind: "note", value })}
            />
          ) : null}
          <div className={styles.actions}>
            <Button onClick={() => void saveEdit()} disabled={isSaving}>
              {isSaving ? "Saving..." : "Save"}
            </Button>
            <Button variant="secondary" onClick={cancelEditing}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={showDeleteModal}
        title="Delete this entry?"
        description={buildDeleteSummary(entry)}
        confirmLabel={isDeleting ? "Deleting..." : "Delete"}
        onCancel={() => setShowDeleteModal(false)}
        onConfirm={() => void confirmDelete()}
      />
    </section>
  );
}

function renderReadOnlyFields(entry: {
  type: string;
  data: Record<string, unknown>;
}, globalUnits: { weightUnit: "kg" | "lbs"; heightUnit: HeightDisplayUnit }) {
  if (entry.type === "medication") {
    const record = entry.data;
    const rows = [
      ["Molecule", getMedicationDrugName(record)],
      ["Formulation", getString(record.brand)],
      [
        "Dose",
        `${getDisplayValue(record.dose)} ${getString(record.doseUnit) || ""}`.trim(),
      ],
      ["Notes", getString(record.notes) || "—"],
    ];
    return (
      <div className={styles.fields}>
        <h3 className={styles.metricHeading}>Medication</h3>
        {rows.map(([label, value]) => (
          <div key={label} className={styles.row}>
            <span className={styles.rowLabel}>{label}</span>
            <span className={styles.rowValue}>{value || "—"}</span>
          </div>
        ))}
      </div>
    );
  }

  if (entry.type === "blood-pressure") {
    const record = entry.data;
    const rows = [
      ["Systolic", getDisplayValue(record.systolic)],
      ["Diastolic", getDisplayValue(record.diastolic)],
      ["Pulse", getDisplayValue(record.pulse) || "—"],
      ["Source", getString(record.source) || "—"],
      ["Arm", getString(record.arm) || "—"],
      ["Position", getString(record.position) || "—"],
      ["Notes", getString(record.notes) || "—"],
    ];
    return (
      <div className={styles.fields}>
        <h3 className={styles.metricHeading}>Blood Pressure</h3>
        {rows.map(([label, value]) => (
          <div key={label} className={styles.row}>
            <span className={styles.rowLabel}>{label}</span>
            <span className={styles.rowValue}>{value || "—"}</span>
          </div>
        ))}
      </div>
    );
  }

  if (entry.type === "heart-rate") {
    const record = entry.data;
    const rows = [
      [
        "Heart rate",
        getDisplayValue(record.bpm)
          ? `${getDisplayValue(record.bpm)} bpm`
          : "—",
      ],
      ["Source", getString(record.source) || "—"],
      ["Notes", getString(record.notes) || "—"],
    ];
    return (
      <div className={styles.fields}>
        <h3 className={styles.metricHeading}>Heart Rate</h3>
        {rows.map(([label, value]) => (
          <div key={label} className={styles.row}>
            <span className={styles.rowLabel}>{label}</span>
            <span className={styles.rowValue}>{value || "—"}</span>
          </div>
        ))}
      </div>
    );
  }

  if (entry.type === "weight") {
    const record = entry.data;
    const storedValue = asNumber(record.value);
    const storedUnit = asWeightUnit(record.unit);
    const displayWeight =
      storedValue !== undefined && storedUnit
        ? `${formatWeightForUnit(storedValue, storedUnit, globalUnits.weightUnit)} ${
            globalUnits.weightUnit
          }`
        : "—";
    const rows = [
      ["Weight", displayWeight],
      ["Source", getString(record.source) || "—"],
      ["Notes", getString(record.notes) || "—"],
    ];
    return (
      <div className={styles.fields}>
        <h3 className={styles.metricHeading}>Weight</h3>
        {rows.map(([label, value]) => (
          <div key={label} className={styles.row}>
            <span className={styles.rowLabel}>{label}</span>
            <span className={styles.rowValue}>{value || "—"}</span>
          </div>
        ))}
      </div>
    );
  }

  if (entry.type === "height") {
    const record = entry.data;
    const inches = asNumber(record.value);
    const rows = [
      [
        "Height",
        inches !== undefined ? formatHeightFromInches(inches, globalUnits.heightUnit) : "—",
      ],
      ["Source", getString(record.source) || "—"],
      ["Notes", getString(record.notes) || "—"],
    ];
    return (
      <div className={styles.fields}>
        <h3 className={styles.metricHeading}>Height</h3>
        {rows.map(([label, value]) => (
          <div key={label} className={styles.row}>
            <span className={styles.rowLabel}>{label}</span>
            <span className={styles.rowValue}>{value || "—"}</span>
          </div>
        ))}
      </div>
    );
  }

  if (entry.type === "note") {
    const record = entry.data;
    const text = getString(record.text);
    const tags = joinTags(record.tags);
    const rows = [
      ["Text", text || "—"],
      ["Tags", tags || "—"],
    ];
    return (
      <div className={styles.fields}>
        <h3 className={styles.metricHeading}>Note</h3>
        {rows.map(([label, value]) => (
          <div key={label} className={styles.row}>
            <span className={styles.rowLabel}>{label}</span>
            <span className={styles.rowValue}>{value || "—"}</span>
          </div>
        ))}
      </div>
    );
  }

  return <p className={styles.emptyText}>Unsupported entry type.</p>;
}

interface MedicationEditFieldsProps {
  value: MedicationEditState;
  onChange: (value: MedicationEditState) => void;
}

function MedicationEditFields({ value, onChange }: MedicationEditFieldsProps) {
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

const MED_DOSE_UNIT_OPTIONS = [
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

interface BloodPressureEditFieldsProps {
  value: BloodPressureEditState;
  onChange: (value: BloodPressureEditState) => void;
  suggestions: string[];
}

function BloodPressureEditFields({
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

function HeartRateEditFields({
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

function WeightEditFields({ value, onChange, suggestions }: WeightEditFieldsProps) {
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

function HeightEditFields({ value, onChange }: HeightEditFieldsProps) {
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

function NoteEditFields({ value, onChange }: NoteEditFieldsProps) {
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

function formatDateTime(timestamp: number): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(timestamp));
}

function toDateTimeLocalString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

function getString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function getDisplayValue(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number") {
    return String(value);
  }
  return "";
}

function asNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string") {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

function asWeightUnit(value: unknown): "kg" | "lbs" | undefined {
  return value === "kg" || value === "lbs" ? value : undefined;
}

function getMedicationDrugName(record: Record<string, unknown>): string {
  if (typeof record.drugName === "string") {
    return record.drugName;
  }
  if (typeof record.medicationType === "string") {
    return record.medicationType;
  }
  return "";
}

function buildDeleteSummary(entry: {
  type: string;
  data: Record<string, unknown>;
  occurredAt: number;
}) {
  const time = formatDateTime(entry.occurredAt);
  if (entry.type === "medication") {
    const brand = getString(entry.data.brand) || "Medication";
    const dose = getDisplayValue(entry.data.dose);
    const unit = getString(entry.data.doseUnit);
    return `Medication: ${brand}${dose ? ` (${dose}${unit ? ` ${unit}` : ""})` : ""} · ${time}. This cannot be undone.`;
  }
  if (entry.type === "blood-pressure") {
    const systolic = getDisplayValue(entry.data.systolic);
    const diastolic = getDisplayValue(entry.data.diastolic);
    return `Blood Pressure: ${systolic}/${diastolic} mmHg · ${time}. This cannot be undone.`;
  }
  if (entry.type === "heart-rate") {
    const bpm = getDisplayValue(entry.data.bpm);
    return `Heart Rate: ${bpm || "—"} bpm · ${time}. This cannot be undone.`;
  }
  if (entry.type === "weight") {
    const value = getDisplayValue(entry.data.value);
    const unit = getString(entry.data.unit);
    return `Weight: ${value}${unit ? ` ${unit}` : ""} · ${time}. This cannot be undone.`;
  }
  if (entry.type === "height") {
    const value = asNumber(entry.data.value);
    return `Height: ${
      value !== undefined ? `${formatHeightFromInches(value, "ft_in")} / ${formatHeightFromInches(value, "cm")}` : "—"
    } · ${time}. This cannot be undone.`;
  }
  if (entry.type === "note") {
    const text = getString(entry.data.text);
    const excerpt = text.length > 50 ? `${text.slice(0, 50)}...` : text;
    return `Note: ${excerpt || "Untitled note"} · ${time}. This cannot be undone.`;
  }
  return `Delete this entry from ${time}? This cannot be undone.`;
}

function isMedicationDoseUnit(value: unknown): value is MedicationDoseUnit {
  return (
    typeof value === "string" &&
    MED_DOSE_UNIT_OPTIONS.some((option) => option.value === value)
  );
}

function isBloodPressureArm(value: unknown): value is BloodPressureArm {
  return value === "left" || value === "right";
}

function isBloodPressurePosition(value: unknown): value is BloodPressurePosition {
  return value === "sitting" || value === "standing" || value === "lying";
}

function isHeightSource(value: unknown): value is HeightSource {
  return value === "manual" || value === "api" || value === "device";
}

function parseTags(rawTags: string): string[] {
  return rawTags
    .split(",")
    .map((tag) => tag.trim())
    .filter((tag) => tag.length > 0);
}

function joinTags(rawTags: unknown): string {
  if (!Array.isArray(rawTags)) {
    return "";
  }
  const tags = rawTags
    .filter((tag): tag is string => typeof tag === "string")
    .map((tag) => tag.trim())
    .filter((tag) => tag.length > 0);
  return tags.join(", ");
}

function trimZeros(value: string): string {
  return value.replace(/\.?0+$/, "");
}
