import type { HeightUnit, WeightUnit } from "@/types/metrics";

export type ThemeMode = "dark" | "light";

export interface LastMedicationSetting {
  typeId: string;
  brandId: string;
  dosageId: string;
}

export interface ProfileSettings {
  dateOfBirth?: string;
  sex?: "male" | "female" | "other";
  heightUnit?: HeightUnit;
}

export interface Settings {
  accentColor?: string;
  weightUnit?: WeightUnit;
  theme?: ThemeMode;
  lastMedication?: LastMedicationSetting;
  lastSyncTimestamp?: number;
  medTypeDrugLinks?: Record<string, string>;
  dateOfBirth?: string;
  sex?: "male" | "female" | "other";
  heightUnit?: HeightUnit;
}

export interface SettingRecord<TValue = unknown> {
  key: string;
  value: TValue;
}
