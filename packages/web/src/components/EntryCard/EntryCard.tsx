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
} from "lucide-react";
import type { Entry } from "@/types/metrics";
import {
  formatHeightForDisplay,
  formatWeightForDisplay,
  type HeightDisplayUnit,
} from "@/features/settings/measurement";
import { useSetting } from "@/db/hooks";
import type { WeightUnit } from "@/types/metrics";
import styles from "@/components/EntryCard/EntryCard.module.css";

interface EntryCardProps {
  entry: Entry;
}

export function EntryCard({ entry }: EntryCardProps) {
  const displayWeightUnitSetting = useSetting<WeightUnit>("weightUnit");
  const displayHeightUnitSetting = useSetting<HeightDisplayUnit>("heightUnit");
  const displayWeightUnit = displayWeightUnitSetting?.value ?? "kg";
  const displayHeightUnit = displayHeightUnitSetting?.value ?? "cm";
  const content = describeEntry(entry, displayWeightUnit, displayHeightUnit);

  return (
    <Link to={`/entry/${entry.id}`} className={styles.cardLink}>
      <article className={styles.card}>
        <div className={styles.left}>
          <content.Icon className={styles.icon} aria-hidden="true" />
          <div className={styles.textBlock}>
            <p className={styles.primary}>{content.primary}</p>
            <p className={styles.secondary}>{content.secondary}</p>
            {content.tags && content.tags.length > 0 ? (
              <div className={styles.tagList} aria-label="Note tags">
                {content.tags.map((tag) => (
                  <span key={tag} className={styles.tagPill}>
                    {tag}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </div>
        <time className={styles.time}>{formatTime(entry.occurredAt)}</time>
      </article>
    </Link>
  );
}

function describeEntry(
  entry: Entry,
  displayWeightUnit: WeightUnit,
  displayHeightUnit: HeightDisplayUnit,
): {
  Icon: typeof Pill;
  primary: string;
  secondary: string;
  tags?: string[];
} {
  const data = toRecord(entry.data);
  if (entry.type === "medication") {
    const brand = asString(data.brand) ?? "Medication";
    const dose = asNumber(data.dose);
    const doseUnit = asString(data.doseUnit);
    const drugName = asString(data.drugName) ?? asString(data.medicationType) ?? "Medication";
    const doseLabel =
      typeof dose === "number" && doseUnit ? `${dose} ${doseUnit}` : "Dose not set";
    return {
      Icon: Pill,
      primary: brand,
      secondary: `${doseLabel} · ${drugName}`,
    };
  }

  if (entry.type === "blood-pressure") {
    const systolic = asNumber(data.systolic);
    const diastolic = asNumber(data.diastolic);
    const pulse = asNumber(data.pulse);
    const source = asString(data.source);
    const reading =
      typeof systolic === "number" && typeof diastolic === "number"
        ? `${systolic}/${diastolic} mmHg`
        : "Blood pressure";
    const details = [
      typeof pulse === "number" ? `Pulse ${pulse} bpm` : undefined,
      source ? `Source ${source}` : undefined,
    ].filter(Boolean);

    return {
      Icon: HeartPulse,
      primary: reading,
      secondary: details.join(" · ") || "Blood pressure entry",
    };
  }

  if (entry.type === "heart-rate") {
    const bpm = asNumber(data.bpm);
    const source = asString(data.source);
    return {
      Icon: Activity,
      primary: typeof bpm === "number" ? `${bpm} bpm` : "Heart Rate",
      secondary: source ? `Source ${source}` : "Heart rate entry",
    };
  }

  if (entry.type === "weight") {
    const value = asNumber(data.value);
    const unit = asWeightUnit(data.unit);
    const source = asString(data.source);
    const display =
      value !== undefined && unit
        ? formatWeightForDisplay(value, unit, displayWeightUnit)
        : undefined;
    return {
      Icon: Scale,
      primary: display ?? "Weight",
      secondary: source ? `Source ${source}` : "Weight entry",
    };
  }

  if (entry.type === "height") {
    const inches = asNumber(data.value);
    const display =
      inches !== undefined
        ? formatHeightForDisplay(inches, displayHeightUnit)
        : undefined;
    const source = asString(data.source);
    return {
      Icon: Ruler,
      primary: display ?? "Height",
      secondary: source ? `Source: ${source}` : "Height entry",
    };
  }

  if (entry.type === "meal") {
    const name = asString(data.name) ?? "Meal";
    const calories = asNumber(data.calories);
    return {
      Icon: UtensilsCrossed,
      primary: name,
      secondary:
        typeof calories === "number" ? `${Math.round(calories)} kcal logged` : "Meal entry",
    };
  }

  if (entry.type === "note") {
    const text = asString(data.text) ?? "";
    const tags = asStringArray(data.tags);
    const excerpt = text.length > 50 ? `${text.slice(0, 50)}...` : text;
    return {
      Icon: StickyNote,
      primary: excerpt || "Note",
      secondary: "Note entry",
      tags,
    };
  }

  if (entry.type === "cognitive-test") {
    const testType = asString(data.testType);
    if (testType === "n_back") {
      const dPrime = asNumber(data.dPrime);
      const accuracy = asNumber(data.accuracy);
      const accuracyPercent =
        typeof accuracy === "number" ? `${Math.round(accuracy * 100)}%` : "—";
      return {
        Icon: Brain,
        primary: "N-Back",
        secondary:
          typeof dPrime === "number"
            ? `d' = ${dPrime.toFixed(2)} · ${accuracyPercent}`
            : `d' = — · ${accuracyPercent}`,
      };
    }

    if (testType === "reaction_time") {
      const medianRt = asNumber(data.medianRtMs);
      const cv = asNumber(data.cv);
      return {
        Icon: Brain,
        primary: "Reaction Time",
        secondary:
          typeof medianRt === "number"
            ? `${Math.round(medianRt)} ms · CV ${typeof cv === "number" ? cv.toFixed(2) : "—"}`
            : "Reaction time result",
      };
    }

    if (testType === "trail_making") {
      const part = asString(data.part);
      const completionTimeMs = asNumber(data.completionTimeMs);
      const seconds =
        typeof completionTimeMs === "number"
          ? `${(completionTimeMs / 1000).toFixed(1)}s`
          : "—";
      return {
        Icon: Brain,
        primary: "Trail Making",
        secondary: `Part ${part ?? "?"} · ${seconds}`,
      };
    }

    if (testType === "digit_span") {
      const mode = asString(data.mode);
      const maxSpan = asNumber(data.maxSpan);
      return {
        Icon: Brain,
        primary: "Digit Span",
        secondary:
          typeof maxSpan === "number"
            ? `${capitalize(mode ?? "mode")} · max span ${maxSpan}`
            : "Digit span result",
      };
    }

    return {
      Icon: Brain,
      primary: "Cognitive Test",
      secondary: "Test result entry",
    };
  }

  return {
    Icon: Pill,
    primary: entry.type,
    secondary: "Entry",
  };
}

function toRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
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

function asWeightUnit(value: unknown): WeightUnit | undefined {
  return value === "kg" || value === "lbs" ? value : undefined;
}

function asStringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const tags = value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
  return tags.length > 0 ? tags : undefined;
}

function capitalize(value: string): string {
  return value.length > 0 ? `${value[0]!.toUpperCase()}${value.slice(1)}` : value;
}

function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}
