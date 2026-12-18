import { Link } from "react-router-dom";
import {
  Activity,
  Brain,
  HeartPulse,
  Pill,
  Ruler,
  Scale,
  StickyNote,
  UtensilsCrossed,
  Utensils,
} from "lucide-react";
import { useGlobalUnits } from "@/db/hooks";
import { summariseCognitiveResult } from "@/features/cognitive-tests/results";
import { readMedication } from "@/features/medications/medication";
import {
  formatHeightForDisplay,
  formatWeightForDisplay,
  normalizeStoredHeightInches,
} from "@/features/settings/measurement";
import type { Entry, HeightUnit, WeightUnit } from "@/types/metrics";
import { formatTime } from "@/utils/time";
import styles from "./EntryCard.module.css";

interface EntryCardProps {
  entry: Entry;
}

interface EntryDisplay {
  Icon: typeof Pill;
  /** The entry's headline: the reading or the name. */
  primary: string;
  /** Qualifier: units, source, or test detail. */
  secondary?: string;
  tags?: string[];
  withFood?: boolean;
}

export function EntryCard({ entry }: EntryCardProps) {
  const units = useGlobalUnits();
  const display = describeEntry(entry, units.weightUnit, units.heightUnit);

  return (
    <Link to={`/entry/${entry.id}`} className={styles.card}>
      <span className={styles.iconWrap} aria-hidden="true">
        <display.Icon size={16} />
      </span>
      <span className={styles.text}>
        <span className={styles.primary}>
          {display.primary}
          {display.withFood ? (
            <Utensils size={12} aria-label="With food" className={styles.foodIcon} />
          ) : null}
        </span>
        {display.secondary ? (
          <span className={styles.secondary}>{display.secondary}</span>
        ) : null}
        {display.tags && display.tags.length > 0 ? (
          <span className={styles.tags}>
            {display.tags.map((tag) => (
              <span key={tag} className={styles.tag}>
                {tag}
              </span>
            ))}
          </span>
        ) : null}
      </span>
      <time className={styles.time} dateTime={new Date(entry.occurredAt).toISOString()}>
        {formatTime(entry.occurredAt)}
      </time>
    </Link>
  );
}

function describeEntry(
  entry: Entry,
  weightUnit: WeightUnit,
  heightUnit: HeightUnit,
): EntryDisplay {
  const data = (entry.data ?? {}) as Record<string, unknown>;

  switch (entry.type) {
    case "medication": {
      const medication = readMedication(entry);
      const name = medication?.brand ?? medication?.drugName ?? "Medication";
      const dose =
        medication?.dose !== undefined
          ? `${medication.dose} ${medication.doseUnit ?? "mg"}`
          : undefined;
      return {
        Icon: Pill,
        primary: dose ? `${name} ${dose}` : name,
        secondary: medication?.drugName !== name ? medication?.drugName : undefined,
        withFood: medication?.withFood,
      };
    }

    case "blood-pressure": {
      const systolic = asNumber(data.systolic);
      const diastolic = asNumber(data.diastolic);
      const pulse = asNumber(data.pulse);
      return {
        Icon: HeartPulse,
        primary:
          systolic !== undefined && diastolic !== undefined
            ? `${systolic}/${diastolic} mmHg`
            : "Blood pressure",
        secondary: joinParts([
          pulse !== undefined ? `${pulse} bpm` : undefined,
          asString(data.arm),
          asString(data.position),
          asString(data.source),
        ]),
      };
    }

    case "heart-rate": {
      const bpm = asNumber(data.bpm);
      return {
        Icon: Activity,
        primary: bpm !== undefined ? `${bpm} bpm` : "Heart rate",
        secondary: asString(data.source),
      };
    }

    case "weight": {
      const value = asNumber(data.value);
      const unit = data.unit;
      return {
        Icon: Scale,
        primary:
          value !== undefined && (unit === "kg" || unit === "lbs")
            ? formatWeightForDisplay(value, unit, weightUnit)
            : "Weight",
        secondary: asString(data.source),
      };
    }

    case "height": {
      const value = asNumber(data.value);
      return {
        Icon: Ruler,
        primary:
          value !== undefined
            ? formatHeightForDisplay(
                normalizeStoredHeightInches(value, data.unit),
                heightUnit,
              )
            : "Height",
        secondary: asString(data.source),
      };
    }

    case "meal": {
      const calories = asNumber(data.calories);
      const protein = asNumber(data.protein);
      return {
        Icon: UtensilsCrossed,
        primary: asString(data.name) ?? "Meal",
        secondary: joinParts([
          calories !== undefined ? `${Math.round(calories)} kcal` : undefined,
          protein !== undefined ? `${Math.round(protein)}g protein` : undefined,
        ]),
      };
    }

    case "note": {
      const text = asString(data.text) ?? "";
      return {
        Icon: StickyNote,
        primary: text.length > 70 ? `${text.slice(0, 70)}…` : text || "Note",
        tags: asStringArray(data.tags),
      };
    }

    case "cognitive-test": {
      const summary = summariseCognitiveResult(data);
      return {
        Icon: Brain,
        primary: summary?.title ?? "Cognitive test",
        secondary: summary?.line,
      };
    }

    default:
      return { Icon: StickyNote, primary: entry.type };
  }
}

function joinParts(parts: Array<string | undefined>): string | undefined {
  const present = parts.filter((part): part is string => Boolean(part));
  return present.length > 0 ? present.join(" · ") : undefined;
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

function asStringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const tags = value.filter(
    (item): item is string => typeof item === "string" && item.trim().length > 0,
  );
  return tags.length > 0 ? tags : undefined;
}
