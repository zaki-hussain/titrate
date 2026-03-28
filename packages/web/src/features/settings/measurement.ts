import type { HeightUnit, WeightUnit } from "@/types/metrics";

export const WEIGHT_UNIT_KEY = "weightUnit";
export const HEIGHT_UNIT_KEY = "heightUnit";

export const DEFAULT_WEIGHT_UNIT: WeightUnit = "kg";
export const DEFAULT_HEIGHT_UNIT: HeightUnit = "cm";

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
  storedUnit: WeightUnit,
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

export function formatNumber(value: number, precision = 1): string {
  if (!Number.isFinite(value)) {
    return "—";
  }

  const factor = 10 ** precision;
  const rounded = Math.round(value * factor) / factor;
  return rounded.toFixed(precision).replace(/\.0+$/, "").replace(/(\.\d*[1-9])0+$/, "$1");
}
