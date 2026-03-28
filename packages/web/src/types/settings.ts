import type { HeightUnit, Molecule, WeightUnit } from "@/types/metrics";

export type ThemeMode = "system" | "light" | "dark";
export const GLOBAL_WEIGHT_UNIT_KEY = "weightUnit";
export const GLOBAL_HEIGHT_UNIT_KEY = "heightUnit";
export const THEME_MODE_KEY = "theme";
export const MEAL_TARGETS_KEY = "mealTargets";

export interface LastMedicationSetting {
  molecule?: Molecule;
  drugId?: string;
  dose?: number;
  withFood?: boolean;
  // Legacy shape retained for compatibility with older stored settings.
  typeId?: string;
  brandId?: string;
  dosageId?: string;
}

export interface ProfileSettings {
  dateOfBirth?: string;
  sex?: "male" | "female" | "other";
  heightUnit?: HeightUnit;
}

export interface MealTargets {
  calories?: number;
  protein?: number;
  carbohydrates?: number;
  fat?: number;
  saturates?: number;
  sugars?: number;
  fibre?: number;
  salt?: number;
}

export interface Settings {
  accentColor?: string;
  weightUnit?: WeightUnit;
  heightUnit?: HeightUnit;
  theme?: ThemeMode;
  lastMedication?: LastMedicationSetting;
  lastSyncTimestamp?: number;
  dateOfBirth?: string;
  sex?: "male" | "female" | "other";
  mealTargets?: MealTargets;
}

export interface SettingRecord<TValue = unknown> {
  key: string;
  value: TValue;
}
