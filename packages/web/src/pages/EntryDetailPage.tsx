import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button, ConfirmDialog, PageHeader } from "@/components/ui";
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
  formatWeightForUnit,
  parseHeightInputToInches,
} from "@/features/settings/measurement";
import type { Entry } from "@/types/metrics";
import { normalizeSourceInput } from "@/utils/sources";
import {
  BloodPressureEditFields,
  HeartRateEditFields,
  HeightEditFields,
  MedicationEditFields,
  NoteEditFields,
  WeightEditFields,
  type EditState,
} from "@/pages/entryDetail/EditFields";
import { renderReadOnlyFields } from "@/pages/entryDetail/ReadOnlyFields";
import {
  asNumber,
  asWeightUnit,
  buildDeleteSummary,
  formatDateTime,
  getDisplayValue,
  getMedicationDrugName,
  getString,
  isBloodPressureArm,
  isBloodPressurePosition,
  isHeightSource,
  isMedicationDoseUnit,
  joinTags,
  parseTags,
  toDateTimeLocalString,
  trimZeros,
} from "@/pages/entryDetail/values";
import styles from "@/pages/EntryDetailPage.module.css";

/**
 * Types with an editor. A meal or a test result has none, and offering Edit
 * for them put up a button that switched to an edit view with no fields.
 */
const EDITABLE_TYPES = new Set<Entry["type"]>([
  "medication",
  "blood-pressure",
  "heart-rate",
  "weight",
  "height",
  "note",
]);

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
            {EDITABLE_TYPES.has(entry.type) ? (
              <Button variant="secondary" onClick={startEditing}>
                Edit
              </Button>
            ) : null}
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
        description={`${buildDeleteSummary(entry)}. This cannot be undone.`}
        confirmLabel={isDeleting ? "Deleting..." : "Delete"}
        onCancel={() => setShowDeleteModal(false)}
        onConfirm={() => void confirmDelete()}
      />
    </section>
  );
}
