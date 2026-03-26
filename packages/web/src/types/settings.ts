import type { WeightUnit } from "@/types/metrics";

export type ThemeMode = "dark" | "light";

export interface LastMedicationSetting {
  typeId: string;
  brandId: string;
  dosageId: string;
}

export interface Settings {
  accentColor?: string;
  weightUnit?: WeightUnit;
  theme?: ThemeMode;
  lastMedication?: LastMedicationSetting;
  lastSyncTimestamp?: number;
}

export interface SettingRecord<TValue = unknown> {
  key: string;
  value: TValue;
}
