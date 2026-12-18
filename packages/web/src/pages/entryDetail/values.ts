import { formatHeightFromInches } from "@/features/settings/measurement";
import type {
  BloodPressureArm,
  BloodPressurePosition,
  HeightSource,
  MedicationDoseUnit,
} from "@/types/metrics";

export function formatDateTime(timestamp: number): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(timestamp));
}

export function toDateTimeLocalString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export function getString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function getDisplayValue(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number") {
    return String(value);
  }
  return "";
}

export function asNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string") {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

export function asWeightUnit(value: unknown): "kg" | "lbs" | undefined {
  return value === "kg" || value === "lbs" ? value : undefined;
}

export function getMedicationDrugName(record: Record<string, unknown>): string {
  if (typeof record.drugName === "string") {
    return record.drugName;
  }
  if (typeof record.medicationType === "string") {
    return record.medicationType;
  }
  return "";
}

export function buildDeleteSummary(entry: {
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

export const MED_DOSE_UNIT_OPTIONS = [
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

export function isMedicationDoseUnit(value: unknown): value is MedicationDoseUnit {
  return (
    typeof value === "string" &&
    MED_DOSE_UNIT_OPTIONS.some((option) => option.value === value)
  );
}

export function isBloodPressureArm(value: unknown): value is BloodPressureArm {
  return value === "left" || value === "right";
}

export function isBloodPressurePosition(value: unknown): value is BloodPressurePosition {
  return value === "sitting" || value === "standing" || value === "lying";
}

export function isHeightSource(value: unknown): value is HeightSource {
  return value === "manual" || value === "api" || value === "device";
}

export function parseTags(rawTags: string): string[] {
  return rawTags
    .split(",")
    .map((tag) => tag.trim())
    .filter((tag) => tag.length > 0);
}

export function joinTags(rawTags: unknown): string {
  if (!Array.isArray(rawTags)) {
    return "";
  }
  const tags = rawTags
    .filter((tag): tag is string => typeof tag === "string")
    .map((tag) => tag.trim())
    .filter((tag) => tag.length > 0);
  return tags.join(", ");
}

export function trimZeros(value: string): string {
  return value.replace(/\.?0+$/, "");
}
