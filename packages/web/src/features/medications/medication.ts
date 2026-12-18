import { getAllDrugs } from "@/data/drug-library";
import { createEntry } from "@/db/operations";
import type { DoseEvent } from "@/features/pharmacokinetics/pkEngine";
import type {
  Drug,
  Entry,
  Molecule,
  Regimen,
  ReleaseType,
} from "@/types/metrics";

export const DEFAULT_DOSE_UNIT = "mg";

const MOLECULE_LABELS: Record<Molecule, string> = {
  methylphenidate: "Methylphenidate",
  dexmethylphenidate: "Dexmethylphenidate",
  d_amphetamine: "Dexamfetamine",
  mixed_amphetamine_salts: "Mixed amphetamine salts",
  lisdexamfetamine: "Lisdexamfetamine",
  atomoxetine: "Atomoxetine",
  guanfacine: "Guanfacine",
  viloxazine: "Viloxazine",
  other: "Other",
};

const RELEASE_TYPE_LABELS: Record<ReleaseType, string> = {
  ir: "Immediate release",
  xr_biphasic: "Extended release",
  xr_oros: "Extended release (OROS)",
  xr_prodrug: "Prodrug",
  xr_custom: "Extended release (custom)",
};

const RELEASE_TYPE_SHORT: Record<ReleaseType, string> = {
  ir: "IR",
  xr_biphasic: "XR",
  xr_oros: "OROS",
  xr_prodrug: "Prodrug",
  xr_custom: "XR",
};

export function formatMoleculeLabel(molecule: string): string {
  return (
    MOLECULE_LABELS[molecule as Molecule] ??
    molecule
      .split("_")
      .map((part) => `${part.slice(0, 1).toUpperCase()}${part.slice(1)}`)
      .join(" ")
  );
}

export function formatReleaseTypeLabel(releaseType: ReleaseType): string {
  return RELEASE_TYPE_LABELS[releaseType] ?? releaseType;
}

export function formatReleaseTypeShort(releaseType: ReleaseType): string {
  return RELEASE_TYPE_SHORT[releaseType] ?? releaseType.toUpperCase();
}

export function formatDose(doseMg: number, unit = DEFAULT_DOSE_UNIT): string {
  const rounded = Math.round(doseMg * 100) / 100;
  return `${rounded} ${unit}`;
}

/* ------------------------------------------------------------------ *
 * Reading medication entries
 * ------------------------------------------------------------------ */

/** The fields of a medication entry, parsed defensively. */
export interface MedicationSnapshot {
  drugId?: string;
  /** Formulation name, e.g. "Concerta". */
  brand?: string;
  /** Molecule name, e.g. "Methylphenidate". */
  drugName?: string;
  dose?: number;
  doseUnit?: string;
  withFood: boolean;
  notes?: string;
}

/**
 * Reads a medication entry's data.
 *
 * Entries are stored as loose records and older ones used `medicationType`
 * where current ones use `drugName`, so every field is checked rather than
 * trusted.
 */
export function readMedication(entry: Entry): MedicationSnapshot | undefined {
  if (entry.type !== "medication" || !entry.data || typeof entry.data !== "object") {
    return undefined;
  }

  const data = entry.data as Record<string, unknown>;

  return {
    drugId: asString(data.drugId),
    brand: asString(data.brand),
    drugName: asString(data.drugName) ?? asString(data.medicationType),
    dose: asNumber(data.dose),
    doseUnit: asString(data.doseUnit) ?? DEFAULT_DOSE_UNIT,
    withFood: data.withFood === true,
    notes: asString(data.notes),
  };
}

/**
 * Finds the drug profile a medication entry refers to.
 *
 * Matches on `drugId` first; entries written before profiles existed only have
 * names, so those fall back to a normalised name match.
 */
export function resolveDrugForMedication(
  medication: MedicationSnapshot,
  drugs: Drug[],
): Drug | undefined {
  if (medication.drugId) {
    const byId = drugs.find((drug) => drug.id === medication.drugId);
    if (byId) {
      return byId;
    }
  }

  const candidates = [medication.brand, medication.drugName]
    .filter((value): value is string => typeof value === "string")
    .map(normaliseIdentifier);

  if (candidates.length === 0) {
    return undefined;
  }

  return drugs.find((drug) =>
    candidates.some(
      (candidate) =>
        candidate === normaliseIdentifier(drug.id) ||
        candidate === normaliseIdentifier(drug.name),
    ),
  );
}

/** Short description of an entry, e.g. "Concerta 36 mg". */
export function describeMedicationEntry(entry: Entry): string {
  const medication = readMedication(entry);
  if (!medication) {
    return "Medication";
  }

  const name = medication.brand ?? medication.drugName ?? "Medication";
  if (medication.dose === undefined) {
    return name;
  }

  return `${name} ${formatDose(medication.dose, medication.doseUnit)}`;
}

/* ------------------------------------------------------------------ *
 * Logging doses
 * ------------------------------------------------------------------ */

export interface LogDoseInput {
  drug: Drug;
  doseMg: number;
  occurredAt: number;
  withFood: boolean;
  notes?: string;
}

/**
 * Records a dose.
 *
 * Both the drug id and the resolved names are stored: the id drives the
 * concentration model, and the names keep an entry readable if the profile is
 * later edited or a custom profile is deleted.
 */
export async function logDose(input: LogDoseInput): Promise<Entry> {
  return createEntry({
    type: "medication",
    occurredAt: input.occurredAt,
    data: {
      drugId: input.drug.id,
      brand: input.drug.name,
      drugName: formatMoleculeLabel(input.drug.molecule),
      dose: input.doseMg,
      doseUnit: DEFAULT_DOSE_UNIT,
      withFood: input.withFood,
      notes: input.notes?.trim() || undefined,
    },
  });
}

/** Builds the dose events for one drug, for the concentration model. */
export function buildDoseEvents(entries: Entry[], drug: Drug): DoseEvent[] {
  const events: DoseEvent[] = [];

  for (const entry of entries) {
    const medication = readMedication(entry);
    if (!medication || medication.dose === undefined || medication.dose <= 0) {
      continue;
    }

    if (resolveDrugForMedication(medication, [drug])?.id !== drug.id) {
      continue;
    }

    events.push({
      time: entry.occurredAt,
      doseMg: medication.dose,
      withFood: medication.withFood,
    });
  }

  return events.sort((left, right) => left.time - right.time);
}

/* ------------------------------------------------------------------ *
 * Regimens
 * ------------------------------------------------------------------ */

export function resolveRegimenDrug(
  regimen: Regimen | undefined,
  customDrugs: Drug[],
): Drug | undefined {
  if (!regimen) {
    return undefined;
  }
  return getAllDrugs(customDrugs).find((drug) => drug.id === regimen.drugId);
}

/**
 * The drug the most recent logged dose refers to.
 *
 * Doses carry their own drug, so a history of them is enough to model a
 * concentration curve. Before regimens existed this was the only source, and
 * it still has to work for anyone who logged doses without setting a course.
 */
export function resolveDrugFromRecentDoses(
  entries: Entry[],
  customDrugs: Drug[],
): Drug | undefined {
  const all = getAllDrugs(customDrugs);
  const latest = [...entries]
    .filter((entry) => entry.type === "medication")
    .sort((left, right) => right.occurredAt - left.occurredAt);

  for (const entry of latest) {
    const medication = readMedication(entry);
    if (!medication) {
      continue;
    }
    const drug = resolveDrugForMedication(medication, all);
    if (drug) {
      return drug;
    }
  }
  return undefined;
}

/** e.g. "Concerta 36 mg". */
export function describeRegimen(
  regimen: Regimen,
  drug: Drug | undefined,
): string {
  const name = drug?.name ?? "Unknown profile";
  return `${name} ${formatDose(regimen.doseMg)}`;
}

/** e.g. "08:00 and 13:00", or "As needed" when nothing is scheduled. */
export function describeSchedule(scheduleTimes: string[]): string {
  const times = sortScheduleTimes(scheduleTimes);
  if (times.length === 0) {
    return "As needed";
  }
  if (times.length === 1) {
    return times[0]!;
  }
  return `${times.slice(0, -1).join(", ")} and ${times[times.length - 1]}`;
}

export function sortScheduleTimes(scheduleTimes: string[]): string[] {
  return [...new Set(scheduleTimes.filter(isScheduleTime))].sort();
}

export function isScheduleTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/** Turns "HH:MM" into a timestamp on the given day. */
export function scheduleTimeToTimestamp(time: string, onDay: Date): number {
  const [hours, minutes] = time.split(":").map((part) => Number.parseInt(part, 10));
  const date = new Date(onDay);
  date.setHours(hours ?? 0, minutes ?? 0, 0, 0);
  return date.getTime();
}

export interface SchedulePlan {
  /** Each scheduled time today, and whether a dose is logged near it. */
  slots: Array<{ time: string; timestamp: number; takenAt?: number }>;
  /** Scheduled slots filled — what "N of M today" counts. */
  takenCount: number;
  /** Doses logged today that matched no scheduled slot. */
  extraCount: number;
  /** The next slot still ahead with no dose against it. */
  nextDue?: { time: string; timestamp: number };
  /** Slots whose time has passed with no dose against them. */
  overdue: Array<{ time: string; timestamp: number }>;
}

/**
 * Matches today's logged doses against the scheduled times.
 *
 * A dose counts for the nearest scheduled time within three hours, so a dose
 * taken late still fills its slot rather than looking like a missed dose plus
 * an extra one. Doses outside every window are counted but hold no slot.
 */
export function buildSchedulePlan(
  scheduleTimes: string[],
  doseTimes: number[],
  now = Date.now(),
): SchedulePlan {
  const toleranceMs = 3 * 60 * 60 * 1000;
  const today = new Date(now);
  const slots = sortScheduleTimes(scheduleTimes).map((time) => ({
    time,
    timestamp: scheduleTimeToTimestamp(time, today),
    takenAt: undefined as number | undefined,
  }));

  const unmatched = [...doseTimes].sort((left, right) => left - right);

  for (const doseTime of unmatched) {
    let bestIndex = -1;
    let bestDistance = toleranceMs;

    for (let index = 0; index < slots.length; index += 1) {
      if (slots[index]!.takenAt !== undefined) {
        continue;
      }
      const distance = Math.abs(slots[index]!.timestamp - doseTime);
      if (distance <= bestDistance) {
        bestDistance = distance;
        bestIndex = index;
      }
    }

    if (bestIndex >= 0) {
      slots[bestIndex]!.takenAt = doseTime;
    }
  }

  // A dose taken well after its scheduled time is still that dose. Without
  // this pass, one dose taken four hours late reads as "0 of 1 today, +1
  // extra" — which tells you that you missed a dose you did not miss.
  // "Extra" is then reserved for doses beyond the day's scheduled count.
  for (const doseTime of unmatched) {
    const alreadyMatched = slots.some((slot) => slot.takenAt === doseTime);
    if (alreadyMatched) {
      continue;
    }

    let bestIndex = -1;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (let index = 0; index < slots.length; index += 1) {
      const slot = slots[index]!;
      if (slot.takenAt !== undefined || slot.timestamp > now) {
        continue;
      }
      const distance = Math.abs(slot.timestamp - doseTime);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestIndex = index;
      }
    }

    if (bestIndex >= 0) {
      slots[bestIndex]!.takenAt = doseTime;
    }
  }

  const filled = slots.filter((slot) => slot.takenAt !== undefined);

  // Only a slot still ahead is "due next"; one already past is overdue, and
  // reporting it as upcoming would tell you to take a dose you have missed.
  const nextSlot = slots.find(
    (slot) => slot.takenAt === undefined && slot.timestamp >= now,
  );

  return {
    slots,
    takenCount: filled.length,
    extraCount: Math.max(0, doseTimes.length - filled.length),
    nextDue: nextSlot
      ? { time: nextSlot.time, timestamp: nextSlot.timestamp }
      : undefined,
    overdue: slots
      .filter((slot) => slot.takenAt === undefined && slot.timestamp < now)
      .map((slot) => ({ time: slot.time, timestamp: slot.timestamp })),
  };
}

/* ------------------------------------------------------------------ *
 * Internals
 * ------------------------------------------------------------------ */

function normaliseIdentifier(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_");
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value : undefined;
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
