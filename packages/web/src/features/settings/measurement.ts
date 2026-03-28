import type { HeightUnit, WeightUnit } from "@/types/metrics";

export const WEIGHT_UNIT_KEY = "weightUnit";
export const HEIGHT_UNIT_KEY = "heightUnit";

export const DEFAULT_WEIGHT_UNIT: WeightUnit = "kg";
export const DEFAULT_HEIGHT_UNIT: HeightUnit = "cm";
export const WEIGHT_UNIT_LABEL: Record<WeightUnitLike, string> = {
  kg: "kg",
  lbs: "lbs",
};
export const WEIGHT_UNIT_LABELS = WEIGHT_UNIT_LABEL;

export type WeightUnitLike = WeightUnit;
export type HeightDisplayUnit = HeightUnit;
export type GlobalHeightUnit = HeightDisplayUnit;

export interface GlobalDisplaySettings {
  weightUnit: WeightUnitLike;
  heightUnit: HeightDisplayUnit;
}

const INCHES_PER_FOOT = 12;
const CM_PER_INCH = 2.54;
const LBS_PER_KG = 2.2046226218;

export interface HeightFeetInches {
  feet: number;
  inches: number;
}

export function convertWeightValue(
  value: number,
  fromUnit: WeightUnit,
  toUnit: WeightUnit,
): number {
  if (!Number.isFinite(value) || fromUnit === toUnit) {
    return value;
  }

  if (fromUnit === "kg" && toUnit === "lbs") {
    return value * LBS_PER_KG;
  }

  return value / LBS_PER_KG;
}

export function convertInchesToUnit(
  totalInches: number,
  unit: HeightUnit,
): number {
  if (!Number.isFinite(totalInches)) {
    return totalInches;
  }

  if (unit === "cm") {
    return totalInches * CM_PER_INCH;
  }

  return totalInches;
}

export function convertUnitToInches(
  value: number,
  unit: HeightUnit,
): number {
  if (!Number.isFinite(value)) {
    return value;
  }

  if (unit === "cm") {
    return value / CM_PER_INCH;
  }

  return value;
}

export function feetInchesToTotalInches(
  feet: number,
  inches: number,
): number {
  return feet * INCHES_PER_FOOT + inches;
}

export function totalInchesToFeetInches(
  totalInches: number,
): HeightFeetInches {
  const normalized = Math.max(0, Math.round(totalInches));
  const feet = Math.floor(normalized / INCHES_PER_FOOT);
  const inches = normalized % INCHES_PER_FOOT;

  return { feet, inches };
}

export function formatWeightForDisplay(
  storedValue: number,
  storedUnit: WeightUnitLike,
  displayUnit: WeightUnit,
  precision = 1,
): string {
  const converted = convertWeightValue(storedValue, storedUnit, displayUnit);
  return `${formatNumber(converted, precision)} ${displayUnit}`;
}

export function formatHeightForDisplay(
  storedInches: number,
  displayUnit: HeightUnit,
): string {
  if (!Number.isFinite(storedInches)) {
    return "—";
  }

  if (displayUnit === "cm") {
    const cm = convertInchesToUnit(storedInches, "cm");
    return `${formatNumber(cm, 1)} cm`;
  }

  const { feet, inches } = totalInchesToFeetInches(storedInches);
  return `${feet} ft ${inches} in`;
}

export function inchesToCm(inches: number): number {
  return inches * CM_PER_INCH;
}

export function cmToInches(cm: number): number {
  return cm / CM_PER_INCH;
}

export function inchesToFeetInches(totalInches: number): HeightFeetInches {
  return totalInchesToFeetInches(totalInches);
}

export function normalizeInchesFromFeetInches(
  feet: number,
  inches: number,
): number {
  return feetInchesToTotalInches(feet, inches);
}

export function resolveDisplayWeightUnit(value: unknown): WeightUnitLike {
  return value === "lbs" ? "lbs" : "kg";
}

export function isWeightUnit(value: unknown): value is WeightUnit {
  return value === "kg" || value === "lbs";
}

export function resolveDisplayHeightUnit(value: unknown): HeightDisplayUnit {
  return value === "ft_in" ? "ft_in" : "cm";
}

export function resolveGlobalDisplaySettings(
  weightUnit?: unknown,
  heightUnit?: unknown,
): GlobalDisplaySettings {
  return {
    weightUnit: resolveDisplayWeightUnit(weightUnit),
    heightUnit: resolveDisplayHeightUnit(heightUnit),
  };
}

export function getDisplayWeightValue(
  storedValue: number,
  storedUnit: WeightUnitLike,
  displayUnit: WeightUnitLike,
): number {
  return convertWeightValue(storedValue, storedUnit, displayUnit);
}

export function formatWeightForUnit(
  storedValue: number,
  storedUnit: WeightUnitLike,
  displayUnit: WeightUnitLike,
): string {
  return formatNumber(convertWeightValue(storedValue, storedUnit, displayUnit), 2);
}

export function formatWeight(
  storedValue: number,
  storedUnit: WeightUnitLike,
  displayUnit: WeightUnitLike,
): string {
  return formatWeightForDisplay(storedValue, storedUnit, displayUnit);
}

export function formatHeightFromInches(
  storedInches: number,
  displayUnit: HeightDisplayUnit,
): string {
  return formatHeightForDisplay(storedInches, displayUnit);
}

export function parseHeightInputToInches(input: {
  unit: HeightDisplayUnit;
  feet?: string;
  inches?: string;
  cm?: string;
}): number | undefined {
  if (input.unit === "ft_in") {
    const feet = Number.parseInt(input.feet ?? "", 10);
    const inches = Number.parseFloat(input.inches ?? "");
    if (
      !Number.isFinite(feet) ||
      feet < 0 ||
      !Number.isFinite(inches) ||
      inches < 0 ||
      inches >= INCHES_PER_FOOT
    ) {
      return undefined;
    }
    return normalizeInchesFromFeetInches(feet, inches);
  }

  const cm = Number.parseFloat(input.cm ?? "");
  if (!Number.isFinite(cm) || cm <= 0) {
    return undefined;
  }

  return cmToInches(cm);
}

export function normalizeStoredHeightInches(
  value: number,
  unit: unknown,
): number {
  if (!Number.isFinite(value)) {
    return Number.NaN;
  }

  if (unit === "cm") {
    return cmToInches(value);
  }

  if (unit === "ft_in") {
    return value * INCHES_PER_FOOT;
  }

  return value;
}

export function formatNumber(value: number, precision = 1): string {
  if (!Number.isFinite(value)) {
    return "—";
  }

  const factor = 10 ** precision;
  const rounded = Math.round(value * factor) / factor;
  return rounded.toFixed(precision).replace(/\.0+$/, "").replace(/(\.\d*[1-9])0+$/, "$1");
}
